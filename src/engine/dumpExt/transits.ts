/**
 * Cross-check extension "transits-ext" (docs/ARCHITECTURE.md "Extension registry"; spec transits §8). W1 owner E13a.
 * The oracle side is `oracle/py/transits.py` `transits_ext`, written from the same spec text.
 *
 * Per case, with the case's calc settings and fixed ΔT (the runner applies both): the ledger of the window
 * [jd_ut, jd_ut + 730.5) for the nine grahas against the case chart, its Saturn cycle, and gocara and kakṣyā rows at
 * eight instants t_i = start + (i + 0.5)·730.5/8.
 */
import type { GeoPosition, PlanetId, SaturnZone, SignIndex, TransitEvent } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { kakshyaRow } from '@shared/astro/kakshya'
import { placeGeo } from '../math'
import { gochara, signClass, transitLedgerForChart, transitLongitudes } from '../transits'
import type { DumpExtContext } from './context'

/** transits §8: the window length in days and the number of gocara/kakṣyā sample instants. */
export const TRANSITS_EXT_WINDOW_DAYS = 730.5
export const TRANSITS_EXT_SAMPLES = 8

export interface DumpTransitsStation {
  t_jd: number
  station: 'retrograde' | 'direct'
  lon: number
}

export interface DumpTransitsCrossing {
  t_jd: number
  from: number
  to: number
  motion: 'direct' | 'retrograde'
  contrary: boolean
}

export interface DumpTransitsRaw {
  start_jd: number
  end_jd: number
  open_start: boolean
  open_end: boolean
  sign: number | null
  house: number | null
  phase: 1 | 2 | 3 | null
}

export interface DumpTransitsMerged {
  start_jd: number
  end_jd: number
  open_start: boolean
  open_end: boolean
  phases: { phase: 1 | 2 | 3; start_jd: number; end_jd: number }[]
}

export interface DumpTransitsZone {
  reference: 'moon' | 'lagna'
  reference_sign: number
  raw: DumpTransitsRaw[]
  merged: DumpTransitsMerged[]
}

/** Output shape of "transits-ext" (transits §8; key order as in the spec). */
export interface DumpTransitsExt {
  window: { start_jd: number; end_jd: number }
  natal: { moon_sign: number; lagna_sign: number; moon_lon: number }
  initial: { body: PlanetId; sign: number; nakshatra: number; retrograde: boolean; lon: number }[]
  events: Record<PlanetId, { station: DumpTransitsStation[]; sign: DumpTransitsCrossing[]; nakshatra: DumpTransitsCrossing[] }>
  saturn: {
    search: { lo_jd: number; hi_jd: number; clipped_lo: boolean; clipped_hi: boolean }
    sade_sati: { basis: 'sign' | 'degreeWindow' } & DumpTransitsZone
    ashtama: DumpTransitsZone
    kantaka: DumpTransitsZone
    dhaiya: DumpTransitsZone
  }
  gochara: {
    t_jd: number
    rows: {
      body: PlanetId
      sign: number
      house_moon: number
      house_lagna: number
      favourable: boolean
      vedha_house: number | null
      vedha_by: PlanetId[]
    }[]
  }[]
  kakshya: { t_jd: number; rows: { body: PlanetId; index: number; lord: string; bindu: number | null; bav: number | null; sav: number }[] }[]
}

function zone(z: SaturnZone): DumpTransitsZone {
  return {
    reference: z.reference,
    reference_sign: z.referenceSign,
    raw: z.raw.map((r) => ({
      start_jd: r.start,
      end_jd: r.end,
      open_start: r.openStart,
      open_end: r.openEnd,
      sign: r.sign,
      house: r.house,
      phase: r.phase,
    })),
    merged: z.merged.map((m) => ({
      start_jd: m.start,
      end_jd: m.end,
      open_start: m.openStart,
      open_end: m.openEnd,
      phases: m.phases.map((p) => ({ phase: p.phase, start_jd: p.start, end_jd: p.end })),
    })),
  }
}

function eventLists(events: readonly TransitEvent[]): DumpTransitsExt['events'] {
  const out = {} as DumpTransitsExt['events']
  for (const p of PLANET_IDS) out[p] = { station: [], sign: [], nakshatra: [] }
  for (const e of events) {
    const lists = out[e.body]
    if (e.kind === 'station') lists.station.push({ t_jd: e.jdUt, station: e.station, lon: e.lon })
    else lists[e.kind].push({ t_jd: e.jdUt, from: e.from, to: e.to, motion: e.motion, contrary: e.contrary })
  }
  return out
}

export function transitsExtDump(ctx: DumpExtContext): DumpTransitsExt {
  const chart = ctx.chart
  const settings = chart.settings
  const start = chart.time.jdUt
  const end = start + TRANSITS_EXT_WINDOW_DAYS
  const ledger = transitLedgerForChart(chart, start, end)
  const geo: GeoPosition = placeGeo(chart.input.place)
  const gocharaRows: DumpTransitsExt['gochara'] = []
  const kakshyaRows: DumpTransitsExt['kakshya'] = []
  for (let i = 0; i < TRANSITS_EXT_SAMPLES; i += 1) {
    const t = start + ((i + 0.5) * TRANSITS_EXT_WINDOW_DAYS) / TRANSITS_EXT_SAMPLES
    const lons = transitLongitudes(t, settings, geo)
    const signs = {} as Record<PlanetId, SignIndex>
    for (const p of PLANET_IDS) signs[p] = signClass(lons[p])
    gocharaRows.push({
      t_jd: t,
      rows: gochara(ledger.natal, signs, settings).map((r) => ({
        body: r.body,
        sign: r.sign,
        house_moon: r.houseFromMoon,
        house_lagna: r.houseFromLagna,
        favourable: r.favourable,
        vedha_house: r.vedhaHouse,
        vedha_by: r.vedhaBy,
      })),
    })
    kakshyaRows.push({
      t_jd: t,
      rows: PLANET_IDS.map((p) => {
        const k = kakshyaRow(p, lons[p], chart.ashtakavarga)
        return { body: p, index: k.index, lord: k.lord, bindu: k.bindu, bav: k.bav, sav: k.sav }
      }),
    })
  }
  const s = ledger.saturn
  return {
    window: { start_jd: start, end_jd: end },
    natal: { moon_sign: ledger.natal.moonSign, lagna_sign: ledger.natal.lagnaSign, moon_lon: ledger.natal.moonLon },
    initial: ledger.initial.map((b) => ({ body: b.body, sign: b.sign, nakshatra: b.nakshatra, retrograde: b.retrograde, lon: b.lon })),
    events: eventLists(ledger.events),
    saturn: {
      search: { lo_jd: s.search.lo, hi_jd: s.search.hi, clipped_lo: s.search.clippedLo, clipped_hi: s.search.clippedHi },
      sade_sati: { basis: s.sadeSati.basis, ...zone(s.sadeSati) },
      ashtama: zone(s.ashtama),
      kantaka: zone(s.kantaka),
      dhaiya: zone(s.dhaiya),
    },
    gochara: gocharaRows,
    kakshya: kakshyaRows,
  }
}
