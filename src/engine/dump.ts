/**
 * Cross-check canonical dump (docs/ARCHITECTURE.md "Cross-check canonical dump"): the shared contract between the
 * TypeScript engine and the independent Python oracle (`oracle/dump.py`). Keys, nesting, units and key order match
 * the oracle exactly so that `oracle/compare.py` can diff the two files key by key.
 *
 * Units: longitudes are sidereal degrees [0, 360); instants are JD UT; signs 0..11; nakshatras 0..26; padas 1..4;
 * tithi 1..30 (the dump is 1-based, the engine 0-based); vara 0..6 (Sunday = 0); shadbala components in virupas,
 * `total_rupas` in rupas. `null` marks a quantity that is undefined for the chart (polar sunrise, astro-core §6.2).
 */
import type { ChartResult, DashaPeriod, KarakaCode, PlanetId, PointId, SevenPlanetId, VargaKey } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'

/** Vargas in the dump: the oracle's DUMP_VARGAS (vargas §2 Shodashavarga + §4 D5, D6, D8, D11), in its order. */
export const DUMP_VARGAS: readonly VargaKey[] = [
  'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7', 'D8', 'D9', 'D10', 'D11', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60',
]

/** Points in dump order (the oracle iterates Su..Ke, then As). */
const DUMP_POINTS: readonly PointId[] = [...PLANET_IDS, 'As']

/** Karaka keys of the default `eight` scheme (jaimini-misc §6.1), in the oracle's order. */
const DUMP_KARAKAS: readonly KarakaCode[] = ['AK', 'AmK', 'BK', 'MK', 'PiK', 'PK', 'GK', 'DK']

export interface DumpBody {
  lon: number
  lat: number
  speed: number
  retro: boolean
}

export interface DumpDasha {
  lord: string
  start_jd: number
  end_jd: number
  sub?: DumpDasha[]
}

export interface CanonicalDump {
  id: string
  ayanamsa: number
  bodies: Record<PlanetId, DumpBody> & { As: { lon: number } }
  vargas: Record<string, Record<string, number>>
  nakshatra: Record<string, { index: number; pada: number }>
  vimshottari: DumpDasha[]
  panchanga: {
    sunrise_jd: number | null
    sunset_jd: number | null
    next_sunrise_jd: number | null
    vara: number | null
    tithi: number
    tithi_end_jd: number
    nakshatra: number
    nakshatra_end_jd: number
    yoga: number
    yoga_end_jd: number
    karana: number
    karana_end_jd: number
  }
  ashtakavarga: { bav: Record<SevenPlanetId, number[]>; sav: number[] }
  shadbala: Record<
    SevenPlanetId,
    { sthana: number; dig: number; kala: number; cheshta: number; naisargika: number; drik: number; total_rupas: number }
  > | null
  karakas: Record<string, string | null>
  arudhas: Record<string, number>
  special_lagnas: { hora: number | null; ghati: number | null; bhava: number | null }
  upagrahas: {
    gulika: number | null
    mandi: number | null
    dhuma: number
    vyatipata: number
    parivesha: number
    indrachapa: number
    upaketu: number
  }
}

function dashaNode(p: DashaPeriod, depth: number): DumpDasha {
  const node: DumpDasha = { lord: String(p.key), start_jd: p.startJdUt, end_jd: p.endJdUt }
  if (depth > 1) {
    const kids = p.children
    if (kids === undefined) throw new Error(`dump: vimshottari level ${p.level} has no children (need ${depth} levels)`)
    node.sub = kids.map((k) => dashaNode(k, depth - 1))
  }
  return node
}

/** Canonical dump of a chart computed with default settings (ARCHITECTURE contract). */
export function canonicalDump(id: string, r: ChartResult): CanonicalDump {
  const bodies = {} as CanonicalDump['bodies']
  for (const p of PLANET_IDS) {
    const b = r.bodies[p]
    bodies[p] = { lon: b.lon, lat: b.lat, speed: b.speedLon, retro: b.retrograde }
  }
  bodies.As = { lon: r.lagna.lon }

  const vargas: CanonicalDump['vargas'] = {}
  for (const k of DUMP_VARGAS) {
    const chart = r.vargas.charts[k]
    if (chart === undefined) throw new Error(`dump: varga ${k} was not computed`)
    const row: Record<string, number> = {}
    for (const p of DUMP_POINTS) {
      const pos = chart.positions[p]
      if (pos === undefined) throw new Error(`dump: ${p} missing in ${k}`)
      row[p] = pos.sign
    }
    vargas[k] = row
  }

  const nakshatra: CanonicalDump['nakshatra'] = {}
  for (const p of DUMP_POINTS) {
    const n = p === 'As' ? r.lagna.nakshatra : r.bodies[p].nakshatra
    nakshatra[p] = { index: n.index, pada: n.pada }
  }

  const pan = r.panchanga
  const panchanga: CanonicalDump['panchanga'] = {
    sunrise_jd: pan.sun.sunrise,
    sunset_jd: pan.sun.sunset,
    next_sunrise_jd: pan.sun.nextSunrise,
    vara: pan.vara === null ? null : pan.vara.index,
    tithi: pan.tithi.index + 1, // dump uses 1..30 (engine 0..29)
    tithi_end_jd: pan.tithi.end,
    nakshatra: pan.nakshatra.index,
    nakshatra_end_jd: pan.nakshatra.end,
    yoga: pan.yoga.index,
    yoga_end_jd: pan.yoga.end,
    karana: pan.karana.index,
    karana_end_jd: pan.karana.end,
  }

  const bav = {} as Record<SevenPlanetId, number[]>
  for (const p of SEVEN_PLANET_IDS) bav[p] = [...r.ashtakavarga.bav[p]]

  let shadbala: CanonicalDump['shadbala'] = null
  const sb = r.strength.shadbala
  if (sb !== null) {
    shadbala = {} as NonNullable<CanonicalDump['shadbala']>
    for (const p of SEVEN_PLANET_IDS) {
      const c = sb[p]
      shadbala[p] = {
        sthana: c.sthana,
        dig: c.dig,
        kala: c.kala,
        cheshta: c.cheshta,
        naisargika: c.naisargika,
        drik: c.drik,
        total_rupas: c.rupas,
      }
    }
  }

  // Shared karakas are joined with '/', in assignment order; vacant → null (oracle karakas_dump).
  const karakas: CanonicalDump['karakas'] = {}
  for (const k of DUMP_KARAKAS) {
    const ps = r.karakas.assignments.filter((a) => a.karaka === k && a.planet !== null).map((a) => a.planet as PlanetId)
    karakas[k] = ps.length === 0 ? null : ps.join('/')
  }

  const arudhas: CanonicalDump['arudhas'] = {}
  for (const pada of [...r.arudhas.padas].sort((a, b) => a.house - b.house)) arudhas[`A${pada.house}`] = pada.sign

  const u = r.upagrahas
  return {
    id,
    ayanamsa: r.ayanamsa.trueDeg, // astro-core §2.2: true ayanamsa (the default display value)
    bodies,
    vargas,
    nakshatra,
    vimshottari: r.dashas.vimshottari.periods.map((p) => dashaNode(p, 2)),
    panchanga,
    ashtakavarga: { bav, sav: [...r.ashtakavarga.sav] },
    shadbala,
    karakas,
    arudhas,
    special_lagnas: { hora: r.specialLagnas.hora, ghati: r.specialLagnas.ghati, bhava: r.specialLagnas.bhava },
    upagrahas: {
      gulika: u.gulika?.lon ?? null,
      mandi: u.mandi?.lon ?? null,
      dhuma: u.dhuma,
      vyatipata: u.vyatipata,
      parivesha: u.parivesha,
      indrachapa: u.indrachapa,
      upaketu: u.upaketu,
    },
  }
}
