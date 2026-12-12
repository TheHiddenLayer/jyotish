/**
 * Cross-check extension "transit-spans-ext" (docs/spec/redesign/IR-GO.md §8, for INT to fold into ARCHITECTURE
 * "Extension: transit-spans-ext"): GO1, GO2, GO3, GO5. Owner IR-GO. The oracle side is `oracle/py/transit_spans.py`
 * `transit_spans_ext`, written from the same text.
 *
 * Per case, with the case's calc settings and fixed ΔT (the runner applies both), over the window [jd_ut, jd_ut + 730.5)
 * of "transits-ext": GO1 for the nine grahas; GO2 for Jupiter and Saturn with the natal Moon's and Lagna's signs as
 * targets; GO3 for four (x, reference, variant) triples; GO5 for Jupiter, Saturn and the nodes against the Lagna and the
 * nine, in the dump's own order (§8.1). The natal chart is the case's chart. The section is null when the window, with
 * GO5's 400-day lookback, leaves the ephemeris range, and when the case throws (through the registry).
 */
import type { AyanamsaMode, PlanetId, SignSpan, TransitContact } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { ephemerisRange } from '../ephemeris'
import { PASSAGE_EDGE_DAYS } from '../transits'
import { doubleTransitReply, doubleTransitTargetsOf, gocaraAspectSpansOf, transitContactsFrom, transitSignSpans } from '../transitSpans'
import type { DumpExtContext } from './context'

/** IR-GO §8.1: the window length in days, that of "transits-ext". */
export const TRANSIT_SPANS_EXT_WINDOW_DAYS = 730.5

/** IR-GO §8.1: the GO3 triples, in order. */
const DOUBLE_TRANSIT_CASES: readonly { x: number; reference: 'lagna' | 'moon'; variant: 'x' | 'xOrLordSign' }[] = [
  { x: 7, reference: 'lagna', variant: 'x' },
  { x: 7, reference: 'lagna', variant: 'xOrLordSign' },
  { x: 10, reference: 'moon', variant: 'x' },
  { x: 10, reference: 'moon', variant: 'xOrLordSign' },
]

/** IR-GO §8.1: GO5's transiting bodies (canonical order) and natal points. */
const CONTACT_BODIES: readonly PlanetId[] = ['Ju', 'Sa', 'Ra', 'Ke']
const CONTACT_POINTS: readonly (PlanetId | 'As')[] = ['As', ...PLANET_IDS]

export interface DumpSpan {
  start_jd: number
  end_jd: number
}

/** Output shape of "transit-spans-ext" (IR-GO §8.1; key order as in the spec). */
export interface DumpTransitSpansExt {
  window: DumpSpan
  sign_spans: {
    basis: { ayanamsa: AyanamsaMode; nodes: 'mean' | 'true'; topocentric: boolean }
    spans: {
      body: PlanetId
      signs: { start_jd: number; end_jd: number; sign: number; entered_by: SignSpan['enteredBy']; left_by: SignSpan['leftBy'] }[]
      vakra: DumpSpan[]
    }[]
  }
  aspect_spans: {
    body: 'Ju' | 'Sa'
    target_sign: number
    occupy: DumpSpan[]
    aspect: { start_jd: number; end_jd: number; nth: 3 | 5 | 7 | 9 | 10 }[]
    tag: 'modern'
    source: string
  }[]
  double_transit: {
    x: number
    reference: 'lagna' | 'moon'
    variant: 'x' | 'xOrLordSign'
    spans: DumpSpan[]
    unverified: true
    source: string
  }[]
  contacts: { body: PlanetId; point: PlanetId | 'As'; point_lon: number; t_jd: number; motion: 'direct' | 'retrograde'; pass: number }[]
}

const span = (s: { start: number; end: number }): DumpSpan => ({ start_jd: s.start, end_jd: s.end })

/**
 * IR-GO §8.1 (F2, D10): the dump's order of the contacts, by body (canonical), point (As first, then canonical), point
 * longitude, then instant. It does not turn on sub-millisecond differences between the twins' instants.
 */
function dumpContactOrder(a: TransitContact, b: TransitContact): number {
  return (
    PLANET_IDS.indexOf(a.body) - PLANET_IDS.indexOf(b.body) ||
    CONTACT_POINTS.indexOf(a.point) - CONTACT_POINTS.indexOf(b.point) ||
    a.pointLon - b.pointLon ||
    a.jdUt - b.jdUt
  )
}

export function transitSpansExtDump(ctx: DumpExtContext): DumpTransitSpansExt | null {
  const chart = ctx.chart
  const start = chart.time.jdUt
  const end = start + TRANSIT_SPANS_EXT_WINDOW_DAYS
  const range = ephemerisRange()
  if (start - PASSAGE_EDGE_DAYS < range.jdUtMin || end > range.jdUtMax) return null

  const go1 = transitSignSpans({ input: chart.input, settings: chart.settings, bodies: [...PLANET_IDS], startJdUt: start, endJdUt: end })
  const signsOf = (body: PlanetId): SignSpan[] => {
    const entry = go1.spans.find((s) => s.body === body)
    if (entry === undefined) throw new Error(`transit-spans-ext: GO1 gave no spans for ${body}`)
    return entry.signs
  }
  const ju = signsOf('Ju')
  const sa = signsOf('Sa')
  const moonSign = chart.bodies.Mo.sign
  const lagnaSign = chart.lagna.sign
  const aspectCases: [('Ju' | 'Sa'), number, SignSpan[]][] = [
    ['Ju', moonSign, ju],
    ['Ju', lagnaSign, ju],
    ['Sa', moonSign, sa],
    ['Sa', lagnaSign, sa],
  ]
  const contacts = transitContactsFrom(chart, CONTACT_BODIES, CONTACT_POINTS, start, end)

  return {
    window: { start_jd: start, end_jd: end },
    sign_spans: {
      basis: { ayanamsa: go1.basis.ayanamsa, nodes: go1.basis.nodes, topocentric: go1.basis.topocentric },
      spans: go1.spans.map((b) => ({
        body: b.body,
        signs: b.signs.map((s) => ({ start_jd: s.start, end_jd: s.end, sign: s.sign, entered_by: s.enteredBy, left_by: s.leftBy })),
        vakra: b.vakra.map(span),
      })),
    },
    aspect_spans: aspectCases.map(([body, target, signs]) => {
      const g = gocaraAspectSpansOf(body, target, signs)
      return {
        body: g.body,
        target_sign: g.targetSign,
        occupy: g.occupy.map(span),
        aspect: g.aspect.map((a) => ({ start_jd: a.start, end_jd: a.end, nth: a.nth })),
        tag: g.tag,
        source: g.source,
      }
    }),
    double_transit: DOUBLE_TRANSIT_CASES.map(({ x, reference, variant }) => {
      const d = doubleTransitReply(variant, doubleTransitTargetsOf(chart, x, reference, variant), ju, sa)
      return { x, reference, variant, spans: d.spans.map(span), unverified: d.unverified, source: d.source }
    }),
    contacts: [...contacts.contacts]
      .sort(dumpContactOrder)
      .map((c) => ({ body: c.body, point: c.point, point_lon: c.pointLon, t_jd: c.jdUt, motion: c.motion, pass: c.pass })),
  }
}
