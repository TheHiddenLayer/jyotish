/**
 * Cross-check extension "bhava-links-ext" (docs/spec/redesign/IC.md §13): DA1, rules and the ARCHITECTURE
 * "Extension: bhava-links-ext" text in docs/spec/redesign/IR-DA.md §7.1. Owner IR-DA. Oracle:
 * `oracle/py/bhava_links.py` `bhava_links_ext`, written from the same text.
 *
 * The table of the case chart from its Lagna (`lagna`) and from its Moon (`moon`), with the case's settings. Every value
 * is an integer, a boolean, a string or null, compared exactly; the reason texts are not dumped (IR-DA §7.1).
 */
import type { BhavaLinks, PlanetId, VargaKey } from '@shared/types'
import { bhavaLinksFrom } from '../bhavaLinks'
import type { DumpExtContext } from './context'

/** IR-DA §7.1: a graha's flags in this order: rules, occupies, node_with_lord, aspects, conjunct_lx, aspects_lx, dusthana. */
export type DumpBhavaLinkFlags = [boolean, boolean, boolean, boolean, boolean, boolean, 6 | 8 | 12 | null]

export interface DumpBhavaLinkHouse {
  x: number
  sign: number
  lord: PlanetId
  lord_sign: number
  lord_house: number
  house_from_lagna: number
  occupants: PlanetId[]
  full_drishti: PlanetId[]
  partial_drishti: PlanetId[]
  sav: number
  matter_varga: { varga: VargaKey; ref_sign: number; x_sign: number; lord: PlanetId; lord_sign: number; house: number; source: string } | null
  lords: Partial<Record<PlanetId, DumpBhavaLinkFlags>>
}

/** One record of the section (IR-DA §7.1), keys in this order. */
export interface DumpBhavaLinksRecord {
  reference: BhavaLinks['reference']
  co_lord_variant: string
  source: string
  houses: DumpBhavaLinkHouse[]
}

/** Output shape of "bhava-links-ext" (IR-DA §7.1). */
export interface DumpBhavaLinksExt {
  lagna: DumpBhavaLinksRecord
  moon: DumpBhavaLinksRecord
}

function dumpRecord(r: BhavaLinks): DumpBhavaLinksRecord {
  return {
    reference: r.reference,
    co_lord_variant: r.coLordVariant,
    source: r.source,
    houses: r.houses.map((h) => {
      // `lords` keys stay in CANON order: bhavaLinksFrom inserts them in that order (IR-DA §2.3)
      const lords: DumpBhavaLinkHouse['lords'] = {}
      for (const [g, f] of Object.entries(h.lords) as [PlanetId, NonNullable<(typeof h.lords)[PlanetId]>][]) {
        lords[g] = [f.rules, f.occupies, f.nodeWithLord, f.aspects, f.conjunctLx, f.aspectsLx, f.rulesDusthanaFromX]
      }
      const mv = h.matterVarga
      return {
        x: h.x,
        sign: h.sign,
        lord: h.lord,
        lord_sign: h.lordSign,
        lord_house: h.lordHouse,
        house_from_lagna: h.houseFromLagna,
        occupants: [...h.occupants],
        full_drishti: [...h.fullDrishti],
        partial_drishti: [...h.partialDrishti],
        sav: h.sav,
        matter_varga:
          mv === null
            ? null
            : { varga: mv.varga, ref_sign: mv.refSign, x_sign: mv.xSign, lord: mv.lord, lord_sign: mv.lordSign, house: mv.house, source: mv.source },
        lords,
      }
    }),
  }
}

export function bhavaLinksExtDump(ctx: DumpExtContext): DumpBhavaLinksExt {
  const { chart } = ctx
  return {
    lagna: dumpRecord(bhavaLinksFrom(chart, 'lagna', chart.settings)),
    moon: dumpRecord(bhavaLinksFrom(chart, 'moon', chart.settings)),
  }
}
