/**
 * Chart body labels (src/renderer/src/model/labels.ts), hotfix H3: the pada drawn as "UL" is the engine's Upapada
 * (`arudhas.ulHouse`: A12 under `twelfth`, A2 under `byLagnaParity` with an even lagna), and the other pada keeps its
 * own code (display §2.5, §6.2). The Jaimini pada table's row labels (`arudhaRowLabel`) mark the same pada "(UL)".
 * U2: the chart layer — IAST varga names (ṃ), the token set read from the engine (signs, lagna, lagna lord, R / C,
 * ↑ / ↓ from `dignity.dignity` in D1 and E7a `VargaPosition.dignity` in vargas), related sets and the spoken houses.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ChartInput, ChartResult, PlanetId, PointId, VargaKey } from '@shared/types'
import { PLANET_IDS, SHODASHAVARGA_KEYS } from '@shared/types'
import { DEFAULT_DISPLAY_SETTINGS, SPECIAL_POINT_LABELS } from '@shared/constants'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'
import { stateTagVaries } from '../../src/renderer/src/components/planetFacts'
import { dayArc, lonSpoken, noonFindings, TRUNCATED } from '../../src/renderer/src/instruments/kit/format'
import {
  arudhaCode,
  arudhaRowLabel,
  buildChartBodies,
  buildTransitBodies,
  CANDRA_LAGNA_PRE,
  CANDRA_NAME,
  candraLagnaText,
  centreLagna,
  chartCaption,
  chartKey,
  chartNote,
  chartText,
  chartTokenSet,
  degreeText,
  devaLang,
  EXALT_OPEN_WORDS,
  focusFlags,
  houseLabel,
  indeterminateOf,
  METHOD_IDS,
  methodName,
  NO_OPTIONAL_GROUPS,
  RASI_CHART_NOTE,
  rasiChartNote,
  relatedToGraha,
  relatedToHouse,
  VARGA_IAST,
  VARIES,
  type ChartBody,
  type ChartToken,
} from '../../src/renderer/src/model/labels'
import { signAbbr } from '../../src/renderer/src/model/names'
import { EXALT_OPEN_WORDS as MATRIX_EXALT_OPEN_WORDS } from '../../src/renderer/src/model/vargaView'
import { methodInfo, methodName as vargaMethodName } from '../../src/renderer/src/model/vargaNames'
import { randomCases } from '../unknown-time/helpers'

initEphemeris(resolve('resources/ephe'))

const delhi = (hour: number, minute: number): ChartInput => ({
  name: 'Delhi 2000',
  dateTime: { year: 2000, month: 1, day: 1, hour, minute, second: 0 },
  place: { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' },
  timeMode: 'zone',
})

const PARITY = mergeCalcSettings({ jaimini: { arudha: { upapadaHouse: 'byLagnaParity' } } })
const ARUDHAS = { specialLagnas: false, arudhas: true, upagrahas: false }

function padaBodies(chart: ChartResult): ChartBody[] {
  return buildChartBodies(chart, 'D1', DEFAULT_DISPLAY_SETTINGS, ARUDHAS).filter((b) => b.group === 'arudha')
}

function byKey(bodies: ChartBody[], key: string): ChartBody | undefined {
  return bodies.find((b) => b.key === key)
}

/** Row labels of the Jaimini pada table (views/Jaimini.tsx renders one row per engine pada), by house. */
function tableRows(chart: ChartResult): Map<number, string> {
  const rows = new Map(chart.arudhas.padas.map((p) => [p.house, arudhaRowLabel(p.house, chart.arudhas.ulHouse)] as const))
  expect([...rows.keys()].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  return rows
}

function padaSign(chart: ChartResult, house: number): number {
  const p = chart.arudhas.padas.find((x) => x.house === house)
  if (!p) throw new Error(`no pada A${house}`)
  return p.sign + 1
}

describe('arudhaCode', () => {
  it('AL for A1, UL for the Upapada house, A<n> otherwise', () => {
    expect(arudhaCode(1, 12)).toBe('AL')
    expect(arudhaCode(12, 12)).toBe('UL')
    expect(arudhaCode(2, 12)).toBe('A2')
    expect(arudhaCode(2, 2)).toBe('UL')
    expect(arudhaCode(12, 2)).toBe('A12')
    expect(arudhaCode(1, 2)).toBe('AL')
  })
})

describe('arudhaRowLabel (Jaimini pada table)', () => {
  it('A<n>, with (AL) on A1 and (UL) on the Upapada house only', () => {
    expect(arudhaRowLabel(1, 12)).toBe('A1 (AL)')
    expect(arudhaRowLabel(12, 12)).toBe('A12 (UL)')
    expect(arudhaRowLabel(2, 12)).toBe('A2')
    expect(arudhaRowLabel(2, 2)).toBe('A2 (UL)')
    expect(arudhaRowLabel(12, 2)).toBe('A12')
    expect(arudhaRowLabel(1, 2)).toBe('A1 (AL)')
    expect(arudhaRowLabel(7, 12)).toBe('A7')
  })
})

describe('arudha overlay labels (H3)', () => {
  it('byLagnaParity with an even lagna (Delhi 2000-01-01 00:30 IST): UL is A2, and A12 is drawn as A12', () => {
    const chart = computeChart(delhi(0, 30), PARITY)
    // Precondition: an even lagna (sign index odd: Taurus, Cancer, …), so the engine picks A2.
    expect(chart.lagna.sign % 2).toBe(1)
    expect(chart.arudhas.ulHouse).toBe(2)
    const bodies = padaBodies(chart)
    expect(bodies).toHaveLength(12)
    expect(new Set(bodies.map((b) => b.key)).size).toBe(12)
    expect(byKey(bodies, 'UL')?.sign).toBe(chart.arudhas.ul + 1)
    expect(byKey(bodies, 'UL')?.sign).toBe(padaSign(chart, 2))
    expect(byKey(bodies, 'A12')?.sign).toBe(padaSign(chart, 12))
    expect(byKey(bodies, 'A2')).toBeUndefined()
    expect(byKey(bodies, 'AL')?.sign).toBe(chart.arudhas.al + 1)
    expect(byKey(bodies, 'UL')?.accessibleName).toMatch(/^Upapada, ārūḍha of house 2 \(UL\)/)
    expect(byKey(bodies, 'A12')?.accessibleName).toMatch(/^Ārūḍha of house 12 \(A12\)/)
    // Cell order inside the arudha group follows the house number.
    expect(bodies.map((b) => b.key)).toEqual(['AL', 'UL', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12'])
    // The Jaimini pada table marks the same pada: row A2 is "A2 (UL)", row A12 is plain, and only one row says (UL).
    const rows = tableRows(chart)
    expect(rows.get(2)).toBe('A2 (UL)')
    expect(rows.get(12)).toBe('A12')
    expect(rows.get(1)).toBe('A1 (AL)')
    expect([...rows.values()].filter((l) => l.includes('(UL)'))).toEqual(['A2 (UL)'])
  })

  it('default (twelfth): UL is A12 and A2 keeps its code', () => {
    const chart = computeChart(delhi(0, 30), mergeCalcSettings({}))
    expect(chart.arudhas.ulHouse).toBe(12)
    const bodies = padaBodies(chart)
    expect(byKey(bodies, 'UL')?.sign).toBe(chart.arudhas.ul + 1)
    expect(byKey(bodies, 'UL')?.sign).toBe(padaSign(chart, 12))
    expect(byKey(bodies, 'A2')?.sign).toBe(padaSign(chart, 2))
    expect(byKey(bodies, 'A12')).toBeUndefined()
    const rows = tableRows(chart)
    expect(rows.get(12)).toBe('A12 (UL)')
    expect(rows.get(2)).toBe('A2')
    expect([...rows.values()].filter((l) => l.includes('(UL)'))).toEqual(['A12 (UL)'])
  })

  it('byLagnaParity with an odd lagna keeps UL = A12', () => {
    const chart = computeChart(delhi(17, 30), PARITY)
    expect(chart.lagna.sign % 2).toBe(0)
    expect(chart.arudhas.ulHouse).toBe(12)
    const bodies = padaBodies(chart)
    expect(byKey(bodies, 'UL')?.sign).toBe(padaSign(chart, 12))
    expect(byKey(bodies, 'A2')?.sign).toBe(padaSign(chart, 2))
    expect([...tableRows(chart).values()].filter((l) => l.includes('(UL)'))).toEqual(['A12 (UL)'])
  })

  it('every arudha code drawn is in the display §2.5 label set', () => {
    const known = new Set(SPECIAL_POINT_LABELS)
    expect(known.has('A12')).toBe(true)
    for (const chart of [computeChart(delhi(0, 30), PARITY), computeChart(delhi(17, 30), PARITY)]) {
      for (const b of padaBodies(chart)) expect(known.has(b.key), b.key).toBe(true)
    }
  })

  it('pada labels are D1 only', () => {
    const chart = computeChart(delhi(0, 30), PARITY)
    expect(buildChartBodies(chart, 'D9', DEFAULT_DISPLAY_SETTINGS, ARUDHAS).filter((b) => b.group === 'arudha')).toEqual([])
  })
})

// ===================================================================================================
// The chart layer (U2: DESIGN §4.1 tokens, §5 names, §6 spoken text)
// ===================================================================================================

const april = computeChart({ ...delhi(12, 0), name: 'Delhi April 2000', dateTime: { year: 2000, month: 4, day: 20, hour: 12, minute: 0, second: 0 } }, mergeCalcSettings({}))
const jan = computeChart(delhi(0, 30), mergeCalcSettings({}))
const D = DEFAULT_DISPLAY_SETTINGS

describe('varga names (DESIGN §5; IAST anusvāra is always ṃ)', () => {
  it('every name is IAST with ṃ, never ṁ or a bare "m" before a consonant in -aṃśa', () => {
    for (const [k, n] of Object.entries(VARGA_IAST)) {
      expect(n.iast, k).not.toMatch(/ṁ/)
      expect(n.iast, k).not.toMatch(/amsa|amśa|aṁśa/i)
      if (/aṃśa|yaṃśa/.test(n.iast)) expect(n.iast, k).toMatch(/ṃś/)
      expect(n.deva.length, k).toBeGreaterThan(0)
    }
    expect([VARGA_IAST.D9.iast, VARGA_IAST.D10.iast, VARGA_IAST.D60.iast, CANDRA_NAME.iast]).toEqual(['Navāṃśa', 'Daśāṃśa', 'Ṣaṣṭyaṃśa', 'Candra Lagna'])
  })

  it('each name is one word in two scripts (SCOPE C116): its Devanagari reads back letter by letter to its IAST, `Drekkāṇa` with `द्रेक्काण`', () => {
    // the standard IAST ↔ Devanagari letters (as test/ui/vargaPartName.test.ts reads them, C37; provenance: derived)
    const VOWEL: Readonly<Record<string, string>> = { अ: 'a', आ: 'ā', इ: 'i', ई: 'ī', उ: 'u', ऊ: 'ū', ऋ: 'ṛ', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au' }
    const SIGN: Readonly<Record<string, string>> = { 'ा': 'ā', 'ि': 'i', 'ी': 'ī', 'ु': 'u', 'ू': 'ū', 'ृ': 'ṛ', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au' }
    const CONSONANT: Readonly<Record<string, string>> = {
      क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'ṅ', च: 'c', छ: 'ch', ज: 'j', झ: 'jh', ञ: 'ñ', ट: 'ṭ', ठ: 'ṭh', ड: 'ḍ', ढ: 'ḍh', ण: 'ṇ',
      त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v',
      श: 'ś', ष: 'ṣ', स: 's', ह: 'h',
    }
    const toIast = (deva: string): string => {
      const cs = [...deva]
      let out = ''
      for (let i = 0; i < cs.length; i++) {
        const ch = cs[i]!
        const next = cs[i + 1]
        if (CONSONANT[ch] !== undefined) {
          out += CONSONANT[ch]
          if (next === '्') i++
          else if (next !== undefined && SIGN[next] !== undefined) {
            out += SIGN[next]
            i++
          } else out += 'a'
        } else out += VOWEL[ch] ?? (ch === 'ं' ? 'ṃ' : ch)
      }
      return out
    }
    // the IAST's hyphen (`Nava-navāṃśa`) joins a compound that Devanagari writes as one word
    for (const [k, n] of [...Object.entries(VARGA_IAST), ['Candra', CANDRA_NAME] as const]) expect(toIast(n.deva), `${k} ${n.deva}`).toBe(n.iast.replace(/-/g, '').normalize('NFC').toLowerCase())
    expect(VARGA_IAST.D3).toMatchObject({ iast: 'Drekkāṇa', deva: 'द्रेक्काण' })
  })

  it('chartNote: the Parāśara prefix a narrow heading drops, the method for other schemes, "from Moon" for Candra', () => {
    // IAST spells चर `cara` (issue U2-cf1-IAST: was the English-style `chara`)
    expect(chartNote(jan, 'D9', 'lagna')).toEqual({ pre: 'Parāśara · ', text: 'cara · sthira · dvi', full: 'Parāśara · cara · sthira · dvi' })
    // updated (issue U2-w2r-3): the D1 note is its house rule (`houses.rasiChart`), `whole sign`, on every D1 heading;
    // the bare `sign` read as a leaked key
    expect(chartNote(jan, 'D1', 'lagna')).toEqual({ pre: '', text: 'whole sign', full: 'whole sign' })
    expect(rasiChartNote(jan)).toBe(RASI_CHART_NOTE[jan.settings.core.houses.rasiChart])
    expect(VARGA_IAST.D1.note).toBe('whole sign')
    expect(chartNote(jan, 'D1', 'moon').text).toBe('from Moon')
  })

  it('one wording per rule (issue U2-qa2-6): every heading note is the Vargas tile caption, in every varga and method', () => {
    // the Parāśara notes (D1 included) are vargaNames' captions, so the Kārakāṃśa heading and the D9 tile say the same
    for (const v of Object.keys(VARGA_IAST) as VargaKey[]) {
      const tile = methodInfo(v, 'parashara')
      const note = VARGA_IAST[v].note
      // a varga with no Parāśara scheme note (the extras) shows the method's name on the tile and in the heading alike
      if (note) expect(note, v).toBe(tile.caption)
      else expect(tile.caption, v).toBe(tile.name)
      const pv = structuredClone(jan)
      const vc = pv.vargas.charts[v]
      if (!vc) continue
      vc.method = 'parashara'
      expect(chartNote(pv, v, 'lagna', methodInfo).text, v).toBe(tile.caption)
      if (note) expect(chartNote(pv, v, 'lagna').text, `${v} without the words`).toBe(tile.caption)
    }
    // another method in the tile's own words, prefixed by its name where the caption is not the name
    const pv = structuredClone(jan)
    for (const [v, m] of [['D2', 'kashinatha'], ['D2', 'parivritti'], ['D3', 'somanatha'], ['D60', 'fromAries']] as const) {
      pv.vargas.charts[v]!.method = m
      const info = methodInfo(v, m)
      expect(chartNote(pv, v, 'lagna', methodInfo).text, `${v} ${m}`).toBe(info.caption)
      expect(chartNote(pv, v, 'lagna', methodInfo).full, `${v} ${m}`).toBe(info.caption === info.name ? info.name : `${info.name} · ${info.caption}`)
    }
  })

  it('every varga name is IAST: no English-style ch / sh romanisation (issue U2-qa1-8); the notes are the tiles’ words', () => {
    for (const [k, n] of [...Object.entries(VARGA_IAST), ['Candra', CANDRA_NAME] as const]) expect(n.iast, k).not.toMatch(/ch|sh/i)
    // the scheme notes too (issue U2-cf1-IAST: D9's `chara` was English-style; IAST c is च, ch is छ)
    for (const [k, n] of Object.entries(VARGA_IAST)) expect(n.note, k).not.toMatch(/ch|sh/i)
  })

  it('the heading and centre key: a varga code in every script, the Candra lagna’s the Moon token’s own code (issue cohesion-terms)', () => {
    // the Devanagari Candra card read `Mo Candra lagna चन्द्र लग्न` over its own चं token, legend and table
    for (const script of ['en', 'hi'] as const) {
      for (const hiJupiter of ['गु', 'बृ'] as const) {
        const d = { ...D, labels: { ...D.labels, script, hiJupiter } }
        const moonTok = chartTokenSet(jan, 'D1', 'moon', d)!.tokens.find((t) => t.point === 'Mo')!
        expect(chartKey('D1', 'moon', d), script).toBe(moonTok.abbr)
        expect(chartKey('D1', 'moon', d), script).toBe(script === 'hi' ? 'चं' : 'Mo')
        // tagged as the chart tags its Devanagari runs (DESIGN I8)
        expect(devaLang(chartKey('D1', 'moon', d)), script).toBe(script === 'hi' ? 'sa-Deva' : undefined)
        for (const v of ['D1', 'D9', 'D60'] as VargaKey[]) expect(chartKey(v, 'lagna', d), `${script} ${v}`).toBe(v)
      }
    }
  })

  it('the Candra lagna reads `Lagna = Moon Aq` in the heading caption and the South / East centre alike (issues U2-qa1-14, U2-qa2-5)', () => {
    // no `·` inside the fact: the caption parts its facts with `·`
    expect(candraLagnaText('Aq')).toBe(`${CANDRA_LAGNA_PRE} Aq`)
    expect(candraLagnaText('Aq')).toBe('= Moon Aq')
    const moon = chartTokenSet(jan, 'D1', 'moon', D)!
    const c = chartCaption(jan, moon, D)
    expect(c.lagna).toBe(candraLagnaText(c.sign))
    const own = chartCaption(jan, chartTokenSet(jan, 'D1', 'lagna', D)!, D)
    expect(own.lagna.startsWith(own.sign)).toBe(true)
  })

  it('method names are the Vargas view’s words (vargaNames), and an unknown id is "Other method", never the id', () => {
    const ENGINE = ['parashara', 'parivritti', 'pvrEvenReverse', 'kashinatha', 'suprajarama', 'jagannatha', 'somanatha', 'fromAries', 'pvr', 'navaNavamsa', 'd9ThenD12', 'd12ThenD9', 'd12ThenD12', 'ownSignForward']
    expect([...METHOD_IDS].sort()).toEqual([...ENGINE].sort())
    for (const id of [...ENGINE, 'someFutureMethod']) expect(methodName(id), id).toBe(vargaMethodName(id))
    expect(methodName('someFutureMethod')).toBe('Other method')
    // a D2 charted by Parivṛtti names the method, not the engine id
    const pv = structuredClone(jan)
    pv.vargas.charts.D2!.method = 'parivritti'
    expect(chartNote(pv, 'D2', 'lagna').text).toBe('Parivṛtti')
    pv.vargas.charts.D2!.method = 'd12ThenD9'
    expect(chartNote(pv, 'D2', 'lagna').full).toBe('D9 of D12')
    pv.vargas.charts.D2!.method = 'weird'
    expect(chartNote(pv, 'D2', 'lagna').full).toBe('Other method')
  })
})

describe('token names (the chip popover, DESIGN §4.1): IAST, as display §2.4 spells the special points', () => {
  it('grahas and the lagna in IAST; special lagnas, padas and upagrahas in IAST; transits say so', () => {
    const set = chartTokenSet(jan, 'D1', 'lagna', D, { specialLagnas: true, arudhas: true, upagrahas: true }, april)!
    const nm = new Map([...set.tokens, ...set.transit].map((t) => [t.id, t.name]))
    expect([nm.get('As'), nm.get('Su'), nm.get('Ma'), nm.get('t:Sa')]).toEqual(['Lagna', 'Sūrya', 'Maṅgala', 'Śani, transit'])
    // title case as display §2 (285-287, 282) writes them and the Lagna itself is written (Cohesion #23)
    expect([nm.get('HL'), nm.get('GL'), nm.get('BL')]).toEqual(['Horā Lagna', 'Ghaṭī Lagna', 'Bhāva Lagna'])
    expect([nm.get('AL'), nm.get('A3')]).toEqual(['Ārūḍha Lagna', 'Ārūḍha of house 3 (A3)'])
    expect(['Md', 'Dh', 'Vy', 'Pv', 'IC', 'UK'].map((k) => nm.get(k))).toEqual(['Māndi', 'Dhūma', 'Vyatīpāta', 'Pariveṣa', 'Indracāpa', 'Upaketu'])
    for (const t of [...set.tokens, ...set.transit]) expect(t.name, t.id).not.toMatch(/^(Hora|Ghati|Bhava|Arudha|Dhuma|Vyatipata|Parivesha|Indrachapa|Mandi)\b/)
  })
})

describe('chartTokenSet (DESIGN §4.1): engine facts only, nothing computed in the renderer (D24)', () => {
  it('D1: As and the nine grahas in the engine signs; the lagna lord is the lord of the lagna sign', () => {
    const set = chartTokenSet(jan, 'D1', 'lagna', D)!
    expect(set.tokens.map((t) => t.id)).toEqual(['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'])
    expect(set.lagnaSign).toBe(jan.lagna.sign + 1)
    for (const t of set.tokens) expect(t.sign, t.id).toBe((t.id === 'As' ? jan.lagna.sign : jan.bodies[t.id as PlanetId].sign) + 1)
    expect(set.tokens.filter((t) => t.ll).map((t) => t.id)).toEqual([set.lagnaLord])
    expect(set.transit).toEqual([])
  })

  it('a varga: signs, lagna and in-sign degrees from VargaChart; combustion (a D1 fact) is not drawn there', () => {
    const vc = jan.vargas.charts.D9!
    const set = chartTokenSet(jan, 'D9', 'lagna', D)!
    expect(set.lagnaSign).toBe(vc.lagnaSign + 1)
    for (const t of set.tokens) {
      const pos = vc.positions[t.id as PointId]!
      expect([t.sign, t.deg], t.id).toEqual([pos.sign + 1, pos.vargaDeg])
      expect(t.combust).toBe(false)
    }
  })

  it('Candra lagna counts houses from the Moon’s sign; the transit overlay only joins D1 from the lagna, prefixed "t"', () => {
    const moon = chartTokenSet(jan, 'D1', 'moon', D)!
    expect(moon.lagnaSign).toBe(jan.bodies.Mo.sign + 1)
    const tr = chartTokenSet(jan, 'D1', 'lagna', D, NO_OPTIONAL_GROUPS, april)!
    expect(tr.transit.map((t) => `${t.id}=${t.abbr}@${t.sign}`)).toEqual(PLANET_IDS.map((p) => `t:${p}=t${p}@${april.bodies[p].sign + 1}`))
    expect(chartTokenSet(jan, 'D9', 'lagna', D, NO_OPTIONAL_GROUPS, april)!.transit).toEqual([])
    expect(chartTokenSet(jan, 'D1', 'moon', D, NO_OPTIONAL_GROUPS, april)!.transit).toEqual([])
  })

  it('transit tokens carry the transit chart’s own R and C (issue U2-w2r-1: a combust transit Moon was drawn without its C)', () => {
    // 2026-12-08 20:43 Delhi (the QA's transit date: the gocara table marked Mo and Me C): the transit chart's own
    // combustion flags (engine facts)
    const dec = computeChart({ ...delhi(20, 43), name: 'Delhi December 2026', dateTime: { year: 2026, month: 12, day: 8, hour: 20, minute: 43, second: 0 } }, mergeCalcSettings({}))
    const combust = PLANET_IDS.filter((p) => dec.dignity.combustion[p]?.combust === true)
    expect(combust).toEqual(expect.arrayContaining(['Mo', 'Me']))
    const tr = chartTokenSet(jan, 'D1', 'lagna', D, NO_OPTIONAL_GROUPS, dec)!
    for (const t of tr.transit) {
      const p = t.point as PlanetId
      expect(t.combust, t.id).toBe(combust.includes(p))
      expect(/ combust/.test(t.spoken), t.id).toBe(combust.includes(p))
    }
    // the display-spec body list (the Transit legend reads it) says the same
    const bodies = buildTransitBodies(dec, D)
    for (const b of bodies) expect(b.markers.includes('combust'), b.key).toBe(combust.includes(b.point as PlanetId))
    // under markers.combust off, neither draws C (the natal tokens' rule)
    const off = { ...D, markers: { ...D.markers, combust: false } }
    expect(chartTokenSet(jan, 'D1', 'lagna', off, NO_OPTIONAL_GROUPS, dec)!.transit.some((t) => t.combust)).toBe(false)
    expect(buildTransitBodies(dec, off).some((b) => b.markers.includes('combust'))).toBe(false)
  })

  it('↑ / ↓ in D1 from dignity.dignity: the Sun in Aries in April 2000 is exalted', () => {
    expect(april.bodies.Su.sign).toBe(0)
    expect(april.dignity.dignity.Su).toBe('exalted')
    const set = chartTokenSet(april, 'D1', 'lagna', D)!
    expect(set.tokens.find((t) => t.id === 'Su')!.arrow).toBe('up')
    for (const t of set.tokens) {
      if (t.id === 'As') continue
      const dg = april.dignity.dignity[t.id as PlanetId]
      expect(t.arrow, t.id).toBe(dg === 'exalted' ? 'up' : dg === 'debilitated' ? 'down' : null)
    }
  })

  it('↑ / ↓ in a varga from E7a VargaPosition.dignity, and nothing at all where the engine gives none', () => {
    let arrows = 0
    for (const vk of ['D9', 'D10', 'D3', 'D7', 'D12', 'D60'] as const) {
      const vc = april.vargas.charts[vk]!
      const set = chartTokenSet(april, vk, 'lagna', D)!
      for (const t of set.tokens) {
        if (t.id === 'As') continue
        const dig = vc.positions[t.id as PointId]?.dignity
        const want = !dig || ((t.id === 'Ra' || t.id === 'Ke') && !D.markers.nodesDignity) ? null : dig.inExaltSign ? 'up' : dig.inDebilSign ? 'down' : null
        expect(t.arrow, `${vk} ${t.id}`).toBe(want)
        if (t.arrow) arrows++
      }
    }
    expect(arrows).toBeGreaterThan(0)
    // without the engine's dignity the renderer draws no arrow (it never looks the sign up itself)
    const stripped = structuredClone(april)
    for (const p of Object.values(stripped.vargas.charts.D9!.positions)) if (p) p.dignity = null
    expect(chartTokenSet(stripped, 'D9', 'lagna', D)!.tokens.filter((t) => t.arrow)).toEqual([])
  })
})

describe('related sets and spoken text (DESIGN §4.1, §6)', () => {
  it('relatedToGraha: the graha, its nakṣatra lord, its dispositor and its full-dṛṣṭi partners', () => {
    const rel = relatedToGraha(jan, 'Mo')
    expect(rel.set.has('Mo')).toBe(true)
    expect(rel.set.has(jan.bodies.Mo.nakshatra.lord)).toBe(true)
    const full = jan.dignity.grahaAspects.filter((a) => a.grade === 1)
    expect(rel.aspectsSigns.sort((a, b) => a - b)).toEqual([...new Set(full.filter((a) => a.from === 'Mo').map((a) => a.toSign + 1))].sort((a, b) => a - b))
    for (const p of full.filter((a) => a.toSign === jan.bodies.Mo.sign && a.from !== 'Mo').map((a) => a.from)) expect(rel.set.has(p), p).toBe(true)
  })

  it('relatedToGraha: the grahas in its own sign (yuti) are related in both aspect systems (issue U2-cf1)', () => {
    // the e2e chart: Aq holds Mo Me Ke. With Mo focused, Ke and Me are its yuti partners: neither is dimmed, though
    // Ke is not Mo's star lord or dispositor and a sign casts no dṛṣṭi on itself
    const e2e = computeChart({ name: 'e2e', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    expect(PLANET_IDS.filter((p) => e2e.bodies[p].sign === e2e.bodies.Mo.sign).sort()).toEqual(['Ke', 'Me', 'Mo'])
    expect(e2e.bodies.Mo.nakshatra.lord).not.toBe('Ke')
    for (const kind of ['graha', 'rasi'] as const) {
      const rel = relatedToGraha(e2e, 'Mo', 'full-only', kind)
      expect(['Ke', 'Me'].filter((p) => !rel.set.has(p as PointId)), kind).toEqual([])
      const set = chartTokenSet(e2e, 'D1', 'lagna', D)!
      const f = focusFlags(e2e, set, { kind: 'graha', code: 'Mo' }, { kind, grades: 'full-only', on: true })
      expect(['Ke', 'Me'].filter((id) => f.dim.has(id)), kind).toEqual([])
    }
    // every graha: its sign's other occupants are in its set
    for (const p of PLANET_IDS) {
      const rel = relatedToGraha(e2e, p)
      for (const q of PLANET_IDS) if (e2e.bodies[q].sign === e2e.bodies[p].sign) expect(rel.set.has(q), `${p} ${q}`).toBe(true)
    }
  })

  it('relatedToHouse: lord, occupants and full aspects of a sign, from the engine', () => {
    const sign = jan.lagna.sign + 1
    const r = relatedToHouse(jan, sign)
    expect(r.occupants).toEqual(PLANET_IDS.filter((p) => jan.bodies[p].sign + 1 === sign))
    expect(r.set.has(r.lord)).toBe(true)
  })

  it('houseLabel / chartText read every house in words: sign in IAST and English, lord and its house, never °′″', () => {
    const set = chartTokenSet(jan, 'D1', 'lagna', D)!
    const lines = chartText(set)
    expect(lines).toHaveLength(12)
    expect(lines[0]).toMatch(/^House 1, \S+ \([A-Z][a-z]+\), lord [A-Z][a-z]+ in house \d+[;]/)
    for (const l of lines) expect(l).not.toMatch(/[°′″]/)
    expect(lines.join(' ')).toMatch(/Ascendant/)
  })
})

/** The e2e chart's place (test/e2e: Chennai, 15 Mar 1980). */
const CHENNAI = { name: 'Chennai', lat: 13 + 5 / 60 + 16 / 3600, lon: 80 + 16 / 60 + 42 / 3600, elevation: 14, tz: 'Asia/Kolkata' }

describe('the dimming follows the chart’s dṛṣṭi system (Jaimini rāśi dṛṣṭi, issue U2-r2-5)', () => {
  // the e2e chart: Chennai 1980-03-15 06:45; Le holds Sa Ra, Aq holds Mo Me Ke, Aries Ve
  const e2e = computeChart({ name: 'e2e', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
  const set = chartTokenSet(e2e, 'D1', 'lagna', D)!
  const rasi = { kind: 'rasi' as const, grades: 'full-only' as const, on: true }
  const where = (ids: Iterable<string>): string[] => [...ids].map((id) => `${id}@${set.tokens.find((t) => t.id === id)!.sign}`).sort()

  it('Aries focused under rāśi dṛṣṭi: no token in a sign that aspects Aries is dimmed (Le, Sc, Aq hatched on the Jaimini chart)', () => {
    expect((e2e.dignity.rasiAspects[0] ?? []).map((x) => x + 1).sort((a, b) => a - b)).toEqual([5, 8, 11])
    const f = focusFlags(e2e, set, { kind: 'sign', sign: 1, dimD1: true }, rasi)
    expect(set.tokens.filter((t) => [5, 8, 11].includes(t.sign) && t.kind === 'natal' && !t.as).length).toBeGreaterThan(0)
    expect(where(f.dim).filter((x) => /@(5|8|11)$/.test(x))).toEqual([])
    // the graha-dṛṣṭi relation is still the default (Overview): there Le / Aq occupants do dim
    const g = focusFlags(e2e, set, { kind: 'sign', sign: 1, dimD1: true }, { ...rasi, kind: 'graha' })
    expect(where(g.dim).filter((x) => /@(5|11)$/.test(x)).length).toBeGreaterThan(0)
  })

  it('every graha focused under rāśi dṛṣṭi: nothing it hatches is dimmed, and what lies outside the hatch is its star lord or dispositor', () => {
    for (const p of PLANET_IDS) {
      const f = focusFlags(e2e, set, { kind: 'graha', code: p }, rasi)
      expect(f.hatchSigns.sort((a, b) => a - b), p).toEqual((e2e.dignity.rasiAspects[e2e.bodies[p].sign] ?? []).map((x) => x + 1).sort((a, b) => a - b))
      expect(where(f.dim).filter((x) => f.hatchSigns.includes(Number(x.split('@')[1]))), p).toEqual([])
      const rel = relatedToGraha(e2e, p, 'full-only', 'rasi')
      for (const t of set.tokens) {
        if (t.kind !== 'natal' || t.as || t.point === p || !rel.set.has(t.point!) || f.hatchSigns.includes(t.sign)) continue
        // lit outside the hatch: the star lord, the dispositor, a graha whose sign aspects this one (rāśi dṛṣṭi is mutual),
        // or a graha in its own sign (yuti, issue U2-cf1: Mo focused lights Ke and Me in Aq)
        const own = e2e.bodies[p]
        const ok =
          t.point === own.nakshatra.lord ||
          t.point === (['Ma', 'Ve', 'Me', 'Mo', 'Su', 'Me', 'Ve', 'Ma', 'Ju', 'Sa', 'Sa', 'Ju'] as const)[own.sign] ||
          rel.aspectedBy.includes(t.point as PlanetId) ||
          e2e.bodies[t.point as PlanetId].sign === own.sign
        expect(ok, `${p}: ${t.id}`).toBe(true)
      }
    }
    // Ve in Aries aspects Le, Sc, Aq: Sa Ra (Le) and Mo Me Ke (Aq) are related, none dimmed
    const ve = focusFlags(e2e, set, { kind: 'graha', code: 'Ve' }, rasi)
    expect(['Sa', 'Ra', 'Mo', 'Me', 'Ke'].filter((id) => ve.dim.has(id))).toEqual([])
  })
})

describe('unknown birth time (unknown-time UT-7): the tokens mark exactly what the engine leaves open (issue U2-r2-6)', () => {
  // the e2e unknown-time chart (Vargas step): Chennai, 15 Mar 1980, time unknown
  const ut = computeChart({ name: 'ut', dateTime: { year: 1980, month: 3, day: 15, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
  const keys = new Set(ut.indeterminate ?? [])
  // Updated (U2 Wave 2 close, vargas e2e "Saturn drawn open in the Moon's horā"): a varga reads the engine's sign-only
  // key `vargas.<K>.<P>.sign` (UT-7.2) for a point the engine sign-keys, as a varga chart states the sign and not the
  // part; the sign-and-part key `vargas.<K>.<P>` stays for a point never sign-keyed (every point, on an engine before
  // UT-7.2). It was the sign-and-part key for every point, which marked Saturn's D2 open though it keeps Cancer all day.
  const signKeyed = new Set([...keys].map((x) => /^vargas\.D\d+\.([A-Za-z0-9]+)\.sign$/.exec(x)?.[1]).filter((x): x is string => !!x))
  const vargaKey = (vk: VargaKey, p: string): string => `vargas.${vk}.${p}${signKeyed.has(p) ? '.sign' : ''}`
  const signOpen = (vk: VargaKey, p: PointId): boolean =>
    p === 'As' ? (vk === 'D1' ? keys.has('lagna') : keys.has(vargaKey(vk, 'As'))) : vk === 'D1' ? keys.has(`bodies.${p}.sign`) || keys.has(`vargas.D1.${p}`) : keys.has(vargaKey(vk, p))

  it('a varga marks the sign, not the part: Saturn keeps Cancer (the Moon’s horā) all day in D2, its D9 sign is open; the Lagna is open in every varga', () => {
    // the engine lists Saturn's D2 part open (Virgo 0°01′ into Leo: Virgo's first half and Leo's second, both Cancer)
    // and its D2 sign fixed; its D9 sign open
    expect(['vargas.D2.Sa', 'vargas.D9.Sa.sign'].every((k) => keys.has(k))).toBe(true)
    expect(keys.has('vargas.D2.Sa.sign')).toBe(false)
    const d2 = chartTokenSet(ut, 'D2', 'lagna', D)!
    const d9 = chartTokenSet(ut, 'D9', 'lagna', D)!
    expect(d2.tokens.find((t) => t.id === 'Sa')!.varies).toBe(false)
    // Updated (Wave 2A residue, U2 item 2; rulings W8 / W14): the token's sign is not said to vary, and its degree is,
    // as every surface that writes a degree now marks it where its text changes over the day (a varga's degree moves
    // twice as fast as the D1 one in D2: Saturn's 4′ of the day are 8′ of its horā degree; U2.md §5 deviation 23). It
    // asserted no "varies" at all in the spoken text, from before the degree was spoken open.
    expect(d2.tokens.find((t) => t.id === 'Sa')!.spoken).not.toContain(`sign ${VARIES}`)
    expect(d2.tokens.find((t) => t.id === 'Sa')!.spoken).toContain(`(degree ${VARIES})`)
    expect(d9.tokens.find((t) => t.id === 'Sa')!.varies).toBe(true)
    // Updated (U2 Wave 2A close, engine contract change; spec unknown-time UT-7.2, the always-flagged `vargas.<K>.<X>`
    // row): the engine lists the Lagna's sign-only key beside its part key in every varga but D1 (the Lagna crosses
    // every sign within the day). It listed the part key alone, and this test asserted the sign key absent and the
    // Lagna kept open by the part key. Now the Lagna is open by its own sign key, as Saturn's D9 sign is.
    const VARGAS: VargaKey[] = ['D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60']
    for (const vk of VARGAS) expect([`vargas.${vk}.As`, `vargas.${vk}.As.sign`].filter((k) => !keys.has(k)), vk).toEqual([])
    expect(keys.has('vargas.D1.As.sign')).toBe(false)
    for (const vk of VARGAS) {
      const set = chartTokenSet(ut, vk, 'lagna', D)!
      expect(set.lagnaVaries, vk).toBe(true)
      expect(set.tokens.find((t) => t.id === 'As')!.varies, vk).toBe(true)
      // by that key, not by the part key: the same chart without this varga's Lagna sign key (its part key kept) draws
      // the Lagna's sign fixed
      const bare = { ...ut, indeterminate: (ut.indeterminate ?? []).filter((k) => k !== `vargas.${vk}.As.sign`) }
      const b = chartTokenSet(bare, vk, 'lagna', D)!
      expect(b.lagnaVaries, vk).toBe(false)
      expect(b.tokens.find((t) => t.id === 'As')!.varies, vk).toBe(false)
      // (its sign: its degree, the working moment's Lagna in the varga, is open all the same, and said so: W8)
      expect(b.tokens.find((t) => t.id === 'As')!.spoken, vk).not.toContain(`sign ${VARIES}`)
    }
    // an engine before UT-7.2 (no sign-only key at all): every varga sign reads the sign-and-part key, open whenever the
    // sign is (never a missed "varies"): Saturn's D2 and the Lagna in every varga
    const old = { ...ut, indeterminate: (ut.indeterminate ?? []).filter((k) => !k.endsWith('.sign') || k.startsWith('bodies.')) }
    expect(chartTokenSet(old, 'D2', 'lagna', D)!.tokens.find((t) => t.id === 'Sa')!.varies).toBe(true)
    for (const vk of VARGAS) expect(chartTokenSet(old, vk, 'lagna', D)!.lagnaVaries, vk).toBe(true)
  })

  it('the engine’s keys: the lagna is open, Saturn’s D1 sign is open (Le / Vi), the Sun’s is not', () => {
    expect(keys.size).toBeGreaterThan(100)
    expect(['lagna', 'vargas.D1.Sa', 'vargas.D9.As', 'vargas.D9.Mo'].every((k) => keys.has(k))).toBe(true)
    expect(keys.has('bodies.Su.sign') || keys.has('vargas.D1.Su')).toBe(false)
  })

  it('every token of D1, Candra and the sixteen vargas: varies ⇔ its engine key, spoken "(sign varies with birth time)"', () => {
    let open = 0
    let shut = 0
    for (const vk of ['D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60'] as VargaKey[]) {
      for (const from of vk === 'D1' ? (['lagna', 'moon'] as const) : (['lagna'] as const)) {
        const set = chartTokenSet(ut, vk, from, D)!
        expect(set.lagnaVaries, `${vk} ${from}`).toBe(from === 'moon' ? signOpen('D1', 'Mo') : signOpen(vk, 'As'))
        for (const t of set.tokens) {
          const want = signOpen(vk, t.point!)
          expect(t.varies, `${vk} ${from} ${t.id}`).toBe(want)
          expect(t.spoken.endsWith(`(sign ${VARIES})`), `${vk} ${t.id}: ${t.spoken}`).toBe(want)
          if (want) open += 1
          else shut += 1
        }
      }
    }
    // both kinds occur: the marks are not all-or-nothing
    expect(open).toBeGreaterThan(16)
    expect(shut).toBeGreaterThan(16)
    const d1 = chartTokenSet(ut, 'D1', 'lagna', D)!
    expect(d1.tokens.find((t) => t.id === 'Sa')!.varies).toBe(true)
    expect(d1.tokens.find((t) => t.id === 'Su')!.varies).toBe(false)
    // the houses are the working chart's: every house label says so
    for (let h = 1; h <= 12; h++) expect(houseLabel(d1, h)).toMatch(new RegExp(`^House ${h} \\(${VARIES}\\), `))
  })

  it('an open combustion is marked where the chart states it, as the Grahas table marks its C (QA U2-q1 item 3, ruling W8)', () => {
    // the Overview step's unknown-time chart (Chennai, 16 Mar 1980, the day before amāvasyā): the Moon is combust at the
    // working noon and not at the day's start. The engine keys that per graha (`dignity.combustion.Mo`, since the Wave 2A
    // close; it read the coarse `dignity`), the key the Grahas table's State C reads (planetFacts `stateTagVaries`)
    const ut = computeChart({ name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    expect(new Set(ut.indeterminate).has('dignity.combustion.Mo')).toBe(true)
    expect(ut.dignity.combustion.Mo?.combust).toBe(true)
    const tagged: string[] = []
    for (const from of ['lagna', 'moon'] as const) {
      const set = chartTokenSet(ut, 'D1', from, D)!
      for (const t of set.tokens) {
        if (t.kind !== 'natal' || t.point === null || t.point === 'As') continue
        const p = t.point
        // the chart and the table agree: a drawn C is open exactly where the table's C is
        expect(t.combustVaries, `${from} ${p}`).toBe(t.combust && stateTagVaries(ut, p, 'C'))
        if (t.combustVaries) {
          tagged.push(`${from} ${p}`)
          expect(t.spoken, t.spoken).toContain(`combust (${VARIES})`)
        } else if (t.combust) expect(t.spoken, t.spoken).toMatch(/combust(?! \()/)
        // a graha drawn without a C is never said to have an open combustion. Updated (Wave 2A U2-f3 item 1) from "an
        // open combustion not drawn is spoken too": the engine's one combustion key is the whole dignity record's, so
        // it was said of every graha with an orb, and on this day none of them can be combust (below); ruling W8: a fact
        // that cannot vary is never marked
        expect(t.spoken, `${from} ${p}: ${t.spoken}`).not.toMatch(/combustion/)
      }
    }
    // the Moon's C is the open one drawn
    expect(tagged).toEqual(['lagna Mo', 'moon Mo'])
    // a varga draws no C (its combustion is D1's): nothing there is marked or spoken open
    for (const vk of ['D9', 'D30'] as VargaKey[]) {
      const set = chartTokenSet(ut, vk, 'lagna', D)!
      expect(set.tokens.filter((t) => t.combustVaries || t.spoken.includes('combust')).map((t) => t.id), vk).toEqual([])
    }
    // with the C marker off the chart states no combustion, so it marks none
    const off = chartTokenSet(ut, 'D1', 'lagna', { ...D, markers: { ...D.markers, combust: false } })!
    expect(off.tokens.filter((t) => t.combust || t.combustVaries || t.spoken.includes('combust')).map((t) => t.id)).toEqual([])
  })

  it('a graha that cannot be combust that day is never said to vary: Ma, Me, Ju, Ve, Sa on Chennai 16 Mar 1980 (Wave 2A U2-f3 item 1)', () => {
    const ut = computeChart({ name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    // the coarse key is flagged (by the Moon, which enters combustion that morning)
    expect(new Set(ut.indeterminate).has('dignity')).toBe(true)
    const FIVE = ['Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const
    // the day itself, sampled every three hours and at its last minute: each of the five keeps outside its orb, by 5° at
    // the least (Mercury, 17.2° to 18.5° against 12°), so none can be combust at any birth time that day
    for (const [hour, minute] of [[0, 0], [3, 0], [6, 0], [9, 0], [12, 0], [15, 0], [18, 0], [21, 0], [23, 59]] as const) {
      const k = computeChart({ name: 'k', dateTime: { year: 1980, month: 3, day: 16, hour, minute, second: 0 }, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
      for (const p of FIVE) {
        const cb = k.dignity.combustion[p]
        expect(cb.combust, `${p} at ${hour}:${minute}`).toBe(false)
        expect(cb.distanceDeg - (cb.orbDeg as number), `${p} at ${hour}:${minute}`).toBeGreaterThan(5)
      }
    }
    for (const from of ['lagna', 'moon'] as const) {
      const set = chartTokenSet(ut, 'D1', from, D)!
      for (const p of FIVE) {
        const t = set.tokens.find((x) => x.point === p && x.kind === 'natal')!
        expect([t.combust, t.combustVaries], `${from} ${p}`).toEqual([false, false])
        expect(t.spoken, `${from} ${p}`).not.toMatch(/combust/)
      }
      // "Copy chart as text" and the houses' accessible names say no combustion varies: the Moon's open C alone is said
      const text = chartText(set, 'longitude').join('\n')
      expect(text).not.toMatch(/combustion/)
      expect(text.split(`combust (${VARIES})`).length - 1, from).toBe(1)
    }
  })

  it('the C reads its graha’s own combustion key: Mercury combust all day on 3 Mar 1980 is fixed, the Moon on 16 Mar open (ruling W8)', () => {
    // U2.md §5 deviation 7, retired: the C read the coarse `dignity` record, which another graha raises, so on Chennai
    // 3 Mar 1980 Mercury (6.62° → 4.84° from the Sun over the day against its 12° orb, combust throughout) was greyed,
    // dotted and spoken `combust (varies with birth time)`
    const ut3 = computeChart({ name: 'ut3', dateTime: { year: 1980, month: 3, day: 3, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    const k3 = new Set(ut3.indeterminate)
    // the coarse record is still flagged that day (by another graha), Mercury's own key is not
    expect([k3.has('dignity'), k3.has('dignity.combustion.Me')]).toEqual([true, false])
    // the day itself, every three hours and at its last minute: Mercury inside its orb throughout (external to the lookup)
    for (const [hour, minute] of [[0, 0], [3, 0], [6, 0], [9, 0], [12, 0], [15, 0], [18, 0], [21, 0], [23, 59]] as const) {
      const k = computeChart({ name: 'k', dateTime: { year: 1980, month: 3, day: 3, hour, minute, second: 0 }, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
      expect(k.dignity.combustion.Me.combust, `Me at ${hour}:${minute}`).toBe(true)
    }
    expect(indeterminateOf(ut3).combust('Me')).toBe(false)
    for (const from of ['lagna', 'moon'] as const) {
      const me = chartTokenSet(ut3, 'D1', from, D)!.tokens.find((t) => t.point === 'Me' && t.kind === 'natal')!
      // its C drawn, plain: not open, spoken without "(varies …)"
      expect([me.combust, me.combustVaries], from).toEqual([true, false])
      expect(me.spoken, from).toMatch(/combust(?! \()/)
      expect(me.spoken, from).not.toMatch(/combust \(/)
    }
    // 16 Mar: the Moon's own key is flagged and its drawn C is open; every graha's C follows its own key
    const ut16 = computeChart({ name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    const ind16 = indeterminateOf(ut16)
    expect(ind16.combust('Mo')).toBe(true)
    for (const chart of [ut3, ut16]) {
      const keys = new Set(chart.indeterminate)
      const ind = indeterminateOf(chart)
      for (const p of ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke'] as const) {
        expect(ind.combust(p), `${chart.input.dateTime.day} ${p}`).toBe(keys.has(`dignity.combustion.${p}`))
        const t = chartTokenSet(chart, 'D1', 'lagna', D)!.tokens.find((x) => x.point === p && x.kind === 'natal')!
        expect(t.combustVaries, `${chart.input.dateTime.day} ${p}`).toBe(t.combust && keys.has(`dignity.combustion.${p}`))
      }
    }
    expect(chartTokenSet(ut16, 'D1', 'lagna', D)!.tokens.find((t) => t.point === 'Mo' && t.kind === 'natal')!.spoken).toContain(`combust (${VARIES})`)
    // a known-time chart answers false
    expect(indeterminateOf(computeChart({ name: 'k', dateTime: { year: 1980, month: 3, day: 3, hour: 12, minute: 0, second: 0 }, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))).combust('Me')).toBe(false)
  })

  it('the D1 up arrow reads its exaltation key: a held sign exalted for part of the day draws ↑ open, never plain (SCOPE C98, C127; EX-D-01)', () => {
    // EX-D-01 (IR-BT §10.5, unknown-time UT-7.2 `dignity.<P>.exalted`; test/fixtures/external/IR-BT.json): Chennai
    // 1987-03-06, time unknown. The Moon moves Ta 1.75° → Ta 13.94°: exalted until Ta 3° at 02:25:58 IST, in
    // mūlatrikoṇa after, and at the working noon (Ta 7.87°). Her sign is held, so the chart drew her plain with no
    // arrow: "not exalted", a noon value shown as known (SCOPE C127)
    const exD01 = (exaltationScope: 'bphsSplit' | 'wholeSign'): ChartResult =>
      computeChart({ name: 'EX-D-01', dateTime: { year: 1987, month: 3, day: 6, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({ jaimini: { dignity: { exaltationScope } } }))
    const ut = exD01('bphsSplit')
    const keys = new Set(ut.indeterminate)
    expect([keys.has('dignity.Mo.exalted'), keys.has('bodies.Mo.sign'), ut.dignity.dignity.Mo]).toEqual([true, false, 'moolatrikona'])
    expect(PLANET_IDS.filter((p) => keys.has(`dignity.${p}.exalted`))).toEqual(['Mo'])
    for (const from of ['lagna', 'moon'] as const) {
      const set = chartTokenSet(ut, 'D1', from, D)!
      const mo = set.tokens.find((t) => t.point === 'Mo' && t.kind === 'natal')!
      expect([mo.varies, mo.arrow, mo.arrowVaries, mo.exaltOpen], from).toEqual([false, 'up', true, true])
      expect(mo.spoken, from).toContain(EXALT_OPEN_WORDS)
      // one wording with the Matrix and the strata (vargaView), which say the same case
      expect(EXALT_OPEN_WORDS).toBe(MATRIX_EXALT_OPEN_WORDS)
      // never said as exalted, nor as open with the sign
      expect(mo.spoken.replace(EXALT_OPEN_WORDS, ''), from).not.toMatch(/exalted|sign varies/)
      expect(chartText(set, 'longitude').join('\n'), from).toContain(`Moon ${EXALT_OPEN_WORDS}`)
      // every other graha keeps its working moment's arrow, plain: no other key of the family is listed
      for (const t of set.tokens.filter((x) => x.kind === 'natal' && x.point !== 'Mo' && x.point !== 'As')) {
        expect([t.arrowVaries, t.exaltOpen], `${from} ${t.id}`).toEqual([false, false])
        const dg = ut.dignity.dignity[t.point as PlanetId]
        expect(t.arrow, `${from} ${t.id}`).toBe(dg === 'exalted' ? 'up' : dg === 'debilitated' ? 'down' : null)
      }
    }
    // a varga's arrow is its sign's (vargas §1.5 `inExaltSign`): the D1 key never opens it, nor draws a third case
    for (const vk of ['D9', 'D30'] as VargaKey[]) {
      const mo = chartTokenSet(ut, vk, 'lagna', D)!.tokens.find((t) => t.point === 'Mo' && t.kind === 'natal')!
      expect(mo.exaltOpen, vk).toBe(false)
      if (!mo.varies) expect(mo.arrowVaries, vk).toBe(false)
    }
    // with the arrows off, nothing is drawn or said
    const off = chartTokenSet(ut, 'D1', 'lagna', { ...D, markers: { ...D.markers, exaltDebil: false } })!.tokens.find((t) => t.point === 'Mo' && t.kind === 'natal')!
    expect([off.arrow, off.arrowVaries, off.exaltOpen]).toEqual([null, false, false])
    expect(off.spoken).not.toMatch(/exalted/)
    // under exaltationScope 'wholeSign' the Moon is exalted on the whole of Taurus, so all day: no key, a plain ↑
    const whole = exD01('wholeSign')
    expect(PLANET_IDS.filter((p) => new Set(whole.indeterminate).has(`dignity.${p}.exalted`))).toEqual([])
    const wm = chartTokenSet(whole, 'D1', 'lagna', D)!.tokens.find((t) => t.point === 'Mo' && t.kind === 'natal')!
    expect([wm.arrow, wm.arrowVaries, wm.exaltOpen]).toEqual(['up', false, false])
    expect(wm.spoken).toMatch(/exalted(?! \()/)
    expect(wm.spoken).not.toContain(EXALT_OPEN_WORDS)
  })

  it('the D1 dignity key alone opens no arrow: Mercury on 16 Sep 1987 moves from mūlatrikoṇa to its own sign, never exalted (SCOPE C98, C127)', () => {
    // EX-D-02's negative half (unknown-time UT-7.2): Chennai 1987-09-16, time unknown. Mercury moves Vi 18.99° → Vi
    // 20.46°, in mūlatrikoṇa until Vi 20° at 16:23:48 IST and in its own sign after: `vargas.D1.Me.dignity` is listed,
    // `dignity.Me.exalted` is not. The token draws no arrow and says nothing of exaltation
    const ut = computeChart({ name: 'EX-D-02', dateTime: { year: 1987, month: 9, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    const keys = new Set(ut.indeterminate)
    expect([keys.has('vargas.D1.Me.dignity'), keys.has('dignity.Me.exalted'), ut.dignity.dignity.Me]).toEqual([true, false, 'moolatrikona'])
    expect(PLANET_IDS.filter((p) => keys.has(`dignity.${p}.exalted`))).toEqual([])
    for (const from of ['lagna', 'moon'] as const) {
      const set = chartTokenSet(ut, 'D1', from, D)!
      const me = set.tokens.find((t) => t.point === 'Me' && t.kind === 'natal')!
      expect([me.varies, me.arrow, me.arrowVaries, me.exaltOpen], from).toEqual([false, null, false, false])
      expect(me.spoken, from).not.toMatch(/exalted/)
      expect(set.tokens.filter((t) => t.exaltOpen || (t.arrowVaries && !t.varies)).map((t) => t.id), from).toEqual([])
    }
  })

  it('an arrow open with its sign says its word with the varies words, on D1, the Candra chart and the vargas (SCOPE C133, C107; soundness chart 10)', () => {
    // IR-BT §6.3's example and §14 item 17 (derived, SWE, SIDM_KRISHNAMURTI): soundness chart 10, a birth of 1949-08-23
    // at 23.21° S 45.81° W (zone America/Sao_Paulo), time unknown. Mercury enters Virgo, its exaltation sign, at 11:58:03
    // local time, so under the default `localNoon` it is at Vi 0.0019° at the working moment, exalted, its sign open. Its
    // token said a plain `exalted`, the working moment's dignity stated as known (R-K), qualified only by the trailing
    // `(sign varies …)`
    const input = randomCases(12, 4)[10]!.input
    expect([input.place.tz, input.dateTime.year, input.dateTime.month, input.dateTime.day, input.timeKnown]).toEqual(['America/Sao_Paulo', 1949, 8, 23, false])
    const chart10 = (unknownAnchor: 'localNoon' | 'sunrise'): ChartResult => computeChart(input, mergeCalcSettings({ core: { ayanamsa: { mode: 'KRISHNAMURTI' }, time: { unknownAnchor } } }))
    const noon = chart10('localNoon')
    expect([new Set(noon.indeterminate).has('bodies.Me.sign'), noon.bodies.Me.sign, noon.dignity.dignity.Me]).toEqual([true, 5, 'exalted'])
    const said = `Mercury exalted (${VARIES}) from Siṃha 29 degrees 16 minutes to Kanyā 0 degrees 43 minutes over the birth day (sign ${VARIES})`
    for (const from of ['lagna', 'moon'] as const) {
      const set = chartTokenSet(noon, 'D1', from, D)!
      const me = set.tokens.find((t) => t.point === 'Me' && t.kind === 'natal')!
      expect([me.varies, me.arrow, me.arrowVaries, me.exaltOpen], from).toEqual([true, 'up', true, false])
      // the trailing open sign stays, as the Matrix keeps both
      expect(me.spoken, from).toBe(said)
      // "Copy chart as text" and the house's words say the token so
      expect(chartText(set, 'longitude').join('\n'), from).toContain(said)
    }
    // a varga's arrow is its sign's, drawn open with it: the D3 too
    expect(chartTokenSet(noon, 'D3', 'lagna', D)!.tokens.find((t) => t.point === 'Me' && t.kind === 'natal')!.spoken).toBe(`Mercury exalted (${VARIES}) 0 degrees 0 minutes (sign ${VARIES})`)
    // every graha token of every chart whose arrow is drawn open, by its own key or by its sign, says its word so, and
    // never the word plain; a drawn arrow on a fixed sign without its key keeps its plain word
    let open = 0
    for (const [vk, from] of [['D1', 'moon'] as const, ...SHODASHAVARGA_KEYS.map((k) => [k, 'lagna'] as const)]) {
      for (const t of chartTokenSet(noon, vk, from, D)!.tokens.filter((x) => x.kind === 'natal' && x.arrow !== null && !x.exaltOpen)) {
        const word = t.arrow === 'up' ? 'exalted' : 'debilitated'
        const isOpen = t.varies || t.arrowVaries
        if (isOpen) open += 1
        expect(t.spoken.includes(`${word} (${VARIES})`), `${vk} ${from} ${t.id}: ${t.spoken}`).toBe(isOpen)
        expect(new RegExp(`${word}(?! \\()`).test(t.spoken), `${vk} ${from} ${t.id}: ${t.spoken}`).toBe(!isOpen)
      }
    }
    // seventeen: Mercury's on D1, the Candra chart, D3, D4, D7, D12 and D60, and ten other grahas' in the vargas
    expect(open).toBe(17)
    // under `unknownAnchor: 'sunrise'` Mercury is in Leo at the working moment: no arrow and no exaltation word (§6.3)
    const dawn = chart10('sunrise')
    for (const from of ['lagna', 'moon'] as const) {
      const me = chartTokenSet(dawn, 'D1', from, D)!.tokens.find((t) => t.point === 'Me' && t.kind === 'natal')!
      expect([me.varies, me.arrow, me.arrowVaries, me.exaltOpen], from).toEqual([true, null, false, false])
      expect(me.spoken, from).not.toMatch(/exalted|debilitated/)
    }
  })

  it('a known-time chart marks nothing, and says nothing', () => {
    const known = computeChart({ name: 'k', dateTime: { year: 1980, month: 3, day: 15, hour: 6, minute: 45, second: 0 }, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    expect(known.indeterminate).toBeUndefined()
    for (const vk of ['D1', 'D9', 'D30'] as VargaKey[]) {
      const set = chartTokenSet(known, vk, 'lagna', D)!
      expect(set.lagnaVaries).toBe(false)
      expect(set.tokens.filter((t) => t.varies || t.arrowVaries || t.retroVaries || t.combustVaries || t.degVaries.deg || t.degVaries.dm || t.degVaries.dms)).toEqual([])
      expect(chartText(set).join(' ')).not.toMatch(/varies/)
    }
  })

  it('a degree is marked where its text, at the unit written, changes over the birth day: Su, Ma, Ve at deg, Sa only from dm (Wave 2A residue U2 item 2, rulings W8 / W14)', () => {
    // the Overview step's unknown-time chart: Chennai, 16 Mar 1980. Hand-worked from the engine's charts at the birth
    // day's two ends (00:00 and 23:59:59 IST, no graha stations that day, so each moves one way between them), never from
    // the arcs the code reads: Su 1°45′ → 2°44′, Ma 5°16′ → 4°59′, Ve 16°25′ → 17°30′ change their whole degree; Saturn
    // 29°56′ → 29°51′ (retrograde) reads 29° all day and changes its minutes; the Moon leaves Aquarius (its sign is open)
    const ut16 = computeChart({ name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    const at = (hour: number, minute: number, second: number): ChartResult => computeChart({ name: 'k', dateTime: { year: 1980, month: 3, day: 16, hour, minute, second }, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    const [u0, u1] = [at(0, 0, 0), at(23, 59, 59)]
    expect(PLANET_IDS.every((p) => ut16.unknownTime!.arcs[p].stations.length === 0)).toBe(true)
    const text = (c: ChartResult, p: PlanetId, unit: 'deg' | 'dm'): string => `${c.bodies[p].sign} ${degreeText(c.bodies[p].degInSign, unit, 'latin')}`
    expect([text(u0, 'Su', 'deg'), text(u1, 'Su', 'deg')]).toEqual(['11 1°', '11 2°'])
    expect([text(u0, 'Ma', 'deg'), text(u1, 'Ma', 'deg')]).toEqual(['4 5°', '4 4°'])
    expect([text(u0, 'Ve', 'deg'), text(u1, 'Ve', 'deg')]).toEqual(['0 16°', '0 17°'])
    expect([text(u0, 'Sa', 'dm'), text(u1, 'Sa', 'dm')]).toEqual(['4 29°56′', '4 29°51′'])
    for (const from of ['lagna', 'moon'] as const) {
      const set = chartTokenSet(ut16, 'D1', from, D)!
      const tok = (p: PointId): ChartToken => set.tokens.find((t) => t.point === p && t.kind === 'natal')!
      for (const p of ['Su', 'Ma', 'Ve'] as const) expect(tok(p).degVaries, `${from} ${p}`).toEqual({ deg: true, dm: true, dms: true })
      expect(tok('Sa').degVaries, `${from} Sa`).toEqual({ deg: false, dm: true, dms: true })
      // every fixed-sign graha, each unit, against the day's two ends written at that unit
      for (const p of PLANET_IDS) {
        if (tok(p).varies) continue
        for (const unit of ['deg', 'dm'] as const) expect(tok(p).degVaries[unit], `${from} ${p} ${unit}`).toBe(text(u0, p, unit) !== text(u1, p, unit))
      }
      // an open sign (the Moon, the Lagna) leaves its degree open with it, and says the sign, never the degree twice;
      // the Candra chart has no As under an unknown time (U2 §2)
      for (const p of from === 'lagna' ? (['Mo', 'As'] as const) : (['Mo'] as const)) {
        expect(tok(p).varies, `${from} ${p}`).toBe(true)
        expect(tok(p).degVaries, `${from} ${p}`).toEqual({ deg: true, dm: true, dms: true })
        expect(tok(p).spoken, `${from} ${p}`).not.toContain('degree varies')
      }
      // updated (R-K, U2 §2: the spoken degree was the working moment's, `Sun 2 degrees 14 minutes (degree varies with
      // birth time)`): a graha that moves over the day says its day path in place of a degree, the ends as the day's two
      // charts above write them (no graha stations that day)
      expect(tok('Sa').spoken).toBe('Saturn retrograde from Siṃha 29 degrees 56 minutes to Siṃha 29 degrees 51 minutes over the birth day')
      expect(tok('Su').spoken).toBe('Sun from Mīna 1 degree 45 minutes to Mīna 2 degrees 44 minutes over the birth day')
    }
    // a varga's degree has no range from the engine: open at every unit until it gives one (U2.md §5 deviation 23); its
    // sign keeps its own key (Saturn's D9 sign is fixed on 16 Mar, its degree moves nine times as fast as the D1 one)
    const d9 = chartTokenSet(ut16, 'D9', 'lagna', D)!
    for (const t of d9.tokens) if (t.kind === 'natal') expect(t.degVaries, `D9 ${t.id}`).toEqual({ deg: true, dm: true, dms: true })
    // the secondary points have no degree, so nothing of theirs is open
    const sec = chartTokenSet(ut16, 'D1', 'lagna', D, { specialLagnas: true, arudhas: true, upagrahas: true })!
    for (const t of sec.tokens.filter((x) => x.kind === 'secondary')) expect(t.degVaries, t.id).toEqual({ deg: false, dm: false, dms: false })
  })

  it('no spoken token states a noon value (R-K): a moving graha says its day path, the As no degree, and the Candra chart has no As (IN-sandhi §10, request of S12)', () => {
    // the Overview and Sandhi steps' unknown-time charts (Chennai, 3, 15 and 16 Mar 1980). Before: `Moon 22 degrees 25
    // minutes … As 2 degrees 44 minutes` in the Candra chart's house names and spoken list (S12-lane-rev3-r2). A graha
    // that stations on the birth day moves less than 1′ there on these dates (Jupiter on 20 Aug 1987 keeps its degree),
    // so the range form is read from 16 Mar's Mars given a station inside its day: `between` its least and greatest
    const day = (year: number, month: number, d: number): ChartResult =>
      computeChart({ name: 'ut', dateTime: { year, month, day: d, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    const ut16 = day(1980, 3, 16)
    const ut = ut16.unknownTime!
    const station: ChartResult = { ...ut16, unknownTime: { ...ut, arcs: { ...ut.arcs, Ma: { ...ut.arcs.Ma, stations: [ut16.time.jdUt] } } } }
    const charts = [day(1980, 3, 3), day(1980, 3, 15), ut16, station]
    let paths = 0
    let ranges = 0
    for (const chart of charts) {
      const tag = `${chart.input.dateTime.year}-${chart.input.dateTime.month}-${chart.input.dateTime.day}`
      for (const from of ['lagna', 'moon'] as const) {
        const set = chartTokenSet(chart, 'D1', from, D)!
        // the instruments' own noon scan over the chart's every house name (the cell names, the spoken list, Copy chart
        // as text): no single working-moment value of a moving graha or of the Lagna, in any form
        expect(noonFindings(chartText(set, 'longitude').join('\n'), chart), `${tag} ${from}`).toEqual([])
        for (const p of PLANET_IDS) {
          const t = set.tokens.find((x) => x.point === p && x.kind === 'natal')!
          if (!dayArc(chart, p)) continue
          // the path as the instruments say it (kit/format `lonSpoken`), over the birth day
          const said = lonSpoken(chart, p, TRUNCATED, 'iast')
          expect(t.spoken, `${tag} ${from} ${p}`).toContain(said)
          expect(t.spoken, `${tag} ${from} ${p}`).not.toContain('degree varies')
          if (said.startsWith('between ')) ranges++
          else paths++
        }
        const as = set.tokens.find((t) => t.as)
        if (from === 'moon') expect(as, `${tag} Candra As`).toBeUndefined()
        else expect(as!.spoken, tag).toBe(`Ascendant (sign ${VARIES})`)
      }
    }
    expect([paths > 0, ranges > 0]).toEqual([true, true])
    // a known-time chart keeps its degrees, and its Candra chart its As
    const known = computeChart({ name: 'k', dateTime: { year: 1980, month: 3, day: 16, hour: 6, minute: 45, second: 0 }, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    const moon = chartTokenSet(known, 'D1', 'moon', D)!
    expect(moon.tokens.find((t) => t.as)!.spoken).toMatch(/^Ascendant \d+ degrees? \d+ minutes?$/)
    expect(chartTokenSet(known, 'D1', 'lagna', D)!.tokens.find((t) => t.point === 'Su')!.spoken).toMatch(/^Sun \d+ degrees? \d+ minutes?$/)
  })

  it('the r2 caption and the South / East centre name the Lagna’s sign alone, in D1 and every varga: no working degree (U2 §2, U3 §3)', () => {
    // review 1 of the shell's Port-C lane: on Chennai 16 Mar 1980, time unknown, the caption printed and spoke the
    // working moment's `Lagna Ge 4°11′` (D1) and `Lagna Sc 7°39′` (D9) in the varies mark, while the centre beside it, the
    // Grahas table's As row (`undetermined`) and the Inspector's Birth block (`Lagna Ge`) gave the sign alone
    const ut16 = computeChart({ name: 'ut16', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, timeKnown: false, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    const vargas = Object.keys(ut16.vargas.charts) as VargaKey[]
    expect(vargas).toEqual(expect.arrayContaining(['D1', 'D9']))
    for (const varga of vargas) {
      const set = chartTokenSet(ut16, varga, 'lagna', D)
      if (!set) continue
      const c = chartCaption(ut16, set, D)
      expect(c.deg, varga).toBeNull()
      expect(c.lagna, varga).toBe(c.sign)
      for (const style of ['south', 'east'] as const) expect(centreLagna(set, style, 'lagna', 'en', 'latin').lagna, `${varga} ${style}`).toBe(`Lagna ${c.sign}`)
    }
    expect(chartCaption(ut16, chartTokenSet(ut16, 'D1', 'lagna', D)!, D).lagna).toBe('Ge')
    expect(chartCaption(ut16, chartTokenSet(ut16, 'D9', 'lagna', D)!, D).lagna).toBe('Sc')
    // the time known: the caption keeps the Lagna's degree, as the centre does
    const known = computeChart({ name: 'k', dateTime: { year: 1980, month: 3, day: 16, hour: 12, minute: 0, second: 0 }, place: CHENNAI, timeMode: 'zone' }, mergeCalcSettings({}))
    for (const varga of ['D1', 'D9'] as const) {
      const set = chartTokenSet(known, varga, 'lagna', D)!
      const c = chartCaption(known, set, D)
      expect(c.deg, varga).toMatch(/^\d+°\d+′$/)
      expect(c.lagna, varga).toBe(`${c.sign} ${c.deg}`)
      expect(centreLagna(set, 'south', 'lagna', 'en', 'latin').lagna, varga).toBe(`Lagna ${c.lagna}`)
    }
  })
})

describe('the South / East centre caption (issue U2-cq2: East wrote a Latin `As` beside Devanagari tokens)', () => {
  const chart = computeChart(delhi(12, 0), mergeCalcSettings({}))
  const DEVA = /[\u0900-\u097F]/
  it('South and East name the lagna with the word, as the heading caption does, the sign in the tokens’ script; East has the short line without the degree', () => {
    // updated (review item 4: East's `As Cn 19°24′` read `ल मी 8°38′` under Devanagari, two one-letter abbreviations as
    // if a word): East writes South's `Lagna Cn 19°24′`, and `Lagna Cn` where its narrower square needs the short line
    for (const script of ['en', 'hi'] as const) {
      for (const numerals of ['latin', 'devanagari'] as const) {
        const d = { ...DEFAULT_DISPLAY_SETTINGS, labels: { ...DEFAULT_DISPLAY_SETTINGS.labels, script }, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals } }
        for (const varga of ['D1', 'D9'] as VargaKey[]) {
          const set = chartTokenSet(chart, varga, 'lagna', d)!
          const as = set.tokens.find((t) => t.as)!
          const tag = `${script} ${numerals} ${varga}`
          const sign = signAbbr(set.ascSign - 1, script)
          const east = centreLagna(set, 'east', 'lagna', script, numerals)
          const south = centreLagna(set, 'south', 'lagna', script, numerals)
          expect(east.lagna, tag).toBe(south.lagna)
          expect(east.lagna.startsWith(`Lagna ${sign} `), tag).toBe(true)
          expect(east.lagnaShort, tag).toBe(`Lagna ${sign}`)
          expect(south.lagnaShort, tag).toBeUndefined()
          // never the As token's abbreviation (`ल` under Devanagari, `As` in Latin) before the sign
          expect(east.lagna.startsWith(`${as.abbr} `), tag).toBe(false)
          // the sign is written as the cells write it: Devanagari under the Devanagari script, Latin otherwise
          expect(DEVA.test(sign), tag).toBe(script === 'hi')
        }
        const moon = chartTokenSet(chart, 'D1', 'moon', d)!
        for (const style of ['south', 'east'] as const) {
          const c = centreLagna(moon, style, 'moon', script, numerals)
          expect(c.lagna, `${script} ${style} Candra`).toBe(`Lagna ${candraLagnaText(c.lagnaShort!.slice('Lagna '.length))}`)
        }
      }
    }
  })
})

describe('devaLang (issue U2-f2-8)', () => {
  it('tags a run holding any Devanagari letter, sign or numeral as sa-Deva, and leaves a Latin run to its parent', () => {
    // an abbreviation with its anusvāra, a single letter, Devanagari digits with a Latin degree sign, a sign; then Latin,
    // IAST and empty runs
    expect(devaLang('मं')).toBe('sa-Deva')
    expect(devaLang('व')).toBe('sa-Deva')
    expect(devaLang('१२°')).toBe('sa-Deva')
    expect(devaLang('ॐ')).toBe('sa-Deva')
    expect(devaLang('Ma')).toBeUndefined()
    expect(devaLang('12°')).toBeUndefined()
    expect(devaLang('Rāśi')).toBeUndefined()
    expect(devaLang('')).toBeUndefined()
  })
})
