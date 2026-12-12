/**
 * Cross-check extension "points-ext" (docs/ARCHITECTURE.md "Extension registry"; spec points §9): special points and
 * argalā. W1 owner E9. Oracle: oracle/py/points.py `points_ext`.
 *
 * Read from the case's chart (`ChartResult.points`, `ChartResult.argala`) under its `dump_settings.calc`. Keys in the
 * §9 order; planet lists in PLANET_IDS order; signs and nakshatras 0-based. Floats compare at 1e-9° (the generic
 * recursive comparison); everything else exactly.
 */
import type { ArgalaReference, PlanetId, PointId, SevenPlanetId } from '@shared/types'
import { POINT_IDS } from '@shared/types'
import type { DumpExtContext } from './context'

interface DumpSignLord {
  sign: number
  lord: SevenPlanetId
}

interface DumpNinth extends DumpSignLord {
  kala: number
}

interface DumpKhara {
  navamsa64: DumpSignLord
  drekkana22: DumpSignLord
}

interface DumpArgalaEntry {
  houses: [number, number]
  signs: [number, number]
  givers: PlanetId[]
  obstructors: PlanetId[]
  rule: string
  outcome: string
}

interface DumpArgalaReference {
  reference: ArgalaReference
  sign: number
  reversed: boolean
  reversedBy: 'Ke' | 'Ra' | null
  entries: DumpArgalaEntry[]
}

/** Output shape of "points-ext" (points §9). */
export interface DumpPointsExt {
  indu: { sign: number; lon: number; k: number; r: number; ninthFromLagna: DumpNinth; ninthFromMoon: DumpNinth }
  bhriguBindu: { sign: number; lon: number; arc: number }
  yogi: { sign: number; lon: number; nakshatra: number; planet: PlanetId; duplicate: SevenPlanetId }
  avayogi: { sign: number | null; lon: number | null; nakshatra: number; planet: PlanetId }
  beeja: { sign: number; lon: number }
  kshetra: { sign: number; lon: number }
  khara: { As: DumpKhara; Mo: DumpKhara }
  pushkara: Record<PointId, boolean>
  argala: DumpArgalaReference[]
}

const signLord = (x: DumpSignLord): DumpSignLord => ({ sign: x.sign, lord: x.lord })
const ninth = (x: DumpNinth): DumpNinth => ({ sign: x.sign, lord: x.lord, kala: x.kala })
const khara = (x: DumpKhara): DumpKhara => ({ navamsa64: signLord(x.navamsa64), drekkana22: signLord(x.drekkana22) })

export function pointsExtDump(ctx: DumpExtContext): DumpPointsExt {
  const { points, argala } = ctx.chart
  if (points === undefined || argala === undefined) throw new Error('points-ext: ChartResult.points / argala not computed')
  const { indu, bhriguBindu: bb, yogi, avayogi } = points
  const pushkara = {} as Record<PointId, boolean>
  for (const p of POINT_IDS) pushkara[p] = points.pushkara[p]
  return {
    indu: {
      sign: indu.sign,
      lon: indu.lon,
      k: indu.derivation.k,
      r: indu.derivation.r,
      ninthFromLagna: ninth(indu.derivation.ninthFromLagna),
      ninthFromMoon: ninth(indu.derivation.ninthFromMoon),
    },
    bhriguBindu: { sign: bb.sign, lon: bb.lon, arc: bb.arc },
    yogi: { sign: yogi.sign, lon: yogi.lon, nakshatra: yogi.nakshatra, planet: yogi.yogiPlanet, duplicate: yogi.duplicateYogi },
    avayogi: { sign: avayogi.sign, lon: avayogi.lon, nakshatra: avayogi.nakshatra, planet: avayogi.avayogiPlanet },
    beeja: { sign: points.beeja.sign, lon: points.beeja.lon },
    kshetra: { sign: points.kshetra.sign, lon: points.kshetra.lon },
    khara: { As: khara(points.khara.As), Mo: khara(points.khara.Mo) },
    pushkara,
    argala: argala.byReference.map((r) => ({
      reference: r.reference,
      sign: r.sign,
      reversed: r.reversed,
      reversedBy: r.reversedBy,
      entries: r.entries.map((e) => ({
        houses: [e.houses[0], e.houses[1]],
        signs: [e.signs[0], e.signs[1]],
        givers: [...e.givers],
        obstructors: [...e.obstructors],
        rule: e.rule,
        outcome: e.outcome,
      })),
    })),
  }
}
