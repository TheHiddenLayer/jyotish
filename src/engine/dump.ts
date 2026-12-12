/**
 * Cross-check canonical dump (docs/ARCHITECTURE.md "Cross-check canonical dump"): the shared contract between the
 * TypeScript engine and the independent Python oracle (`oracle/dump.py`). Keys, nesting, units and key order match
 * the oracle exactly so that `oracle/compare.py` can diff the two files key by key.
 *
 * Units: longitudes are sidereal degrees [0, 360); instants are JD UT; signs 0..11; nakshatras 0..26; padas 1..4;
 * tithi 1..30 (the dump is 1-based, the engine 0-based); vara 0..6 (Sunday = 0); shadbala components in virupas,
 * `total_rupas` in rupas. `null` marks a quantity that is undefined for the chart (polar sunrise, astro-core §6.2).
 */
import type { ChartResult, ChoghadiyaQuality, ChoghadiyaSpan, DashaPeriod, DashaTree, KarakaCode, PlanetId, PointId, SevenPlanetId, VargaKey } from '@shared/types'
import { PLANET_IDS, SEVEN_PLANET_IDS } from '@shared/types'
import { runningPath, seDashaEphemeris } from './dasha'
import { strengthExtDump, type DumpStrengthExt } from './dumpStrengthExt'
import { calendarSettings, dayPanchanga, elementSpanAt, RITU_ORDER, yearStart } from './panchanga'
import { dumpExtSections, type DumpExtSections } from './dumpExt'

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

/** ARCHITECTURE "Extension: dashas-ext": a period of the Yogini / Ashtottari / Vimshottari-chain lists. */
export interface DumpExtPeriod {
  lord: string
  start_jd: number
  end_jd: number
}

export interface DumpYoginiPeriod extends DumpExtPeriod {
  yogini: string
}

export interface DumpCharaPeriod {
  sign: number
  start_jd: number
  end_jd: number
}

/** ARCHITECTURE "Extension: dashas-ext" output shape (key order as in the contract and oracle/py/dashas_ext.py). */
export interface DumpDashasExt {
  yogini: (DumpYoginiPeriod & { sub: DumpYoginiPeriod[] })[]
  ashtottari: { applicable: boolean | null; forced: boolean; periods: (DumpExtPeriod & { sub: DumpExtPeriod[] })[] | null }
  chara: { sign: number; cycle: number; years: number; start_jd: number; end_jd: number; sub: DumpCharaPeriod[] }[]
  vimshottari_chains: { offset_years: number; at_jd: number; chain: DumpExtPeriod[] }[]
}

/** ARCHITECTURE "Extension: panchanga-ext": an interval `[start_jd, end_jd)` (JD UT). */
export interface DumpInterval {
  start_jd: number
  end_jd: number
}

export interface DumpLordInterval extends DumpInterval {
  lord: string
}

/** A choghadiya span of "panchanga-ext": its lord and quality (PS §15.5), then the interval. */
export interface DumpChoghadiyaInterval extends DumpLordInterval {
  quality: ChoghadiyaQuality
}

/**
 * ARCHITECTURE "Extension: panchanga-ext" output shape (key order as in the contract and oracle/py/panchanga_ext.py).
 * On a polar day only `date`, `polar` and the three `*_jd` are set; every other field is `null` (contract "Polar").
 */
export interface DumpPanchangaExt {
  date: string
  polar: boolean
  sunrise_jd: number | null
  sunset_jd: number | null
  next_sunrise_jd: number | null
  vara: number | null
  paksha: number | null
  masa: {
    amanta: number
    amanta_adhika: boolean
    kshaya_follows: boolean
    purnimanta: number
    purnimanta_adhika: boolean
    amanta_start_jd: number
    amanta_end_jd: number
  } | null
  year: {
    year_start_jd: number
    shaka: number
    vikram: number
    vikram_kartikadi: number
    kali: number
    samvatsara_south: number
    samvatsara_north: number
    samvatsara_kartikadi: number
    jovian_running: number
  } | null
  ayana: number | null
  ritu: number | null
  solar_month: { sun_sign: number; sankranti_jd: number; next_sankranti_jd: number; sankranti_today_jd: number | null } | null
  rahu_kalam: DumpInterval | null
  yamaganda: DumpInterval | null
  gulika_kalam: DumpInterval | null
  abhijit: DumpInterval | null
  horas: DumpLordInterval[] | null
  choghadiya: { day: DumpChoghadiyaInterval[]; night: DumpChoghadiyaInterval[] } | null
}

/**
 * The canonical dump of one case: the contract keys, then the extension sections of `dumpExt/` (docs/ARCHITECTURE.md
 * "Extension registry") after "dashas-ext".
 */
export interface CanonicalDump extends DumpExtSections {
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
  /** `null` when the section throws (oracle/dump.py does the same). */
  'panchanga-ext': DumpPanchangaExt | null
  ashtakavarga: { bav: Record<SevenPlanetId, number[]>; sav: number[] }
  shadbala: Record<
    SevenPlanetId,
    { sthana: number; dig: number; kala: number; cheshta: number; naisargika: number; drik: number; total_rupas: number }
  > | null
  /** `null` when the section throws (oracle/dump.py does the same). */
  'strength-ext': DumpStrengthExt | null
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
  /** `null` when the section throws (oracle/dump.py does the same). */
  'dashas-ext': DumpDashasExt | null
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

// ---------------------------------------------------------------------------------------------------
// ARCHITECTURE "Extension: dashas-ext". Every value is read from the chart's own DashaTrees (computeChart) or from
// the engine's running-period API (`runningPath`, which expands deeper levels with `expandDasha` exactly as the app's
// expandDasha IPC handler does). No dasha rule is re-derived here.
// ---------------------------------------------------------------------------------------------------

/** Sample offsets of the Vimshottari running chains, in years after birth (contract). */
export const DASHAS_EXT_CHAIN_OFFSETS: readonly number[] = [10, 33.3, 71.7]
/** Year length of the chain sample instants: at_jd = jd_ut + offset_years * this (contract; one multiply, one add). */
const DASHAS_EXT_CHAIN_YEAR_DAYS = 365.256363004
/** Levels of each running chain: MD, AD, PD, SD, PR (contract). */
const DASHAS_EXT_CHAIN_DEPTH = 5

/**
 * Per-case dump settings (contract: optional case field `dump_settings: { ashtottari_force: bool }`). Mirrors
 * oracle/py/dashas_ext.py: a non-object `dump_settings` or a missing key means false; a present non-boolean value
 * is an error for the section.
 */
export function dumpAshtottariForce(dumpSettings: unknown): boolean {
  if (typeof dumpSettings !== 'object' || dumpSettings === null || Array.isArray(dumpSettings)) return false
  const ds = dumpSettings as Record<string, unknown>
  if (!('ashtottari_force' in ds)) return false
  const v = ds['ashtottari_force']
  if (typeof v !== 'boolean') throw new Error('dump: dump_settings.ashtottari_force must be a boolean')
  return v
}

function levelChildren(p: DashaPeriod, system: string): DashaPeriod[] {
  const kids = p.children
  if (kids === undefined) throw new Error(`dump: ${system} level ${p.level} period has no children (need 2 levels)`)
  return kids
}

function extPeriod(p: DashaPeriod): DumpExtPeriod {
  return { lord: String(p.key), start_jd: p.startJdUt, end_jd: p.endJdUt }
}

function yoginiPeriod(p: DashaPeriod): DumpYoginiPeriod {
  if (p.planet === undefined) throw new Error(`dump: yogini period ${String(p.key)} has no planet`)
  return { yogini: String(p.key), lord: p.planet, start_jd: p.startJdUt, end_jd: p.endJdUt }
}

function charaSign(p: DashaPeriod): DumpCharaPeriod {
  if (typeof p.key !== 'number') throw new Error(`dump: chara period key ${String(p.key)} is not a sign index`)
  return { sign: p.key, start_jd: p.startJdUt, end_jd: p.endJdUt }
}

function charaMd(p: DashaPeriod): DumpDashasExt['chara'][number] {
  // The MD's years are the engine's own year offsets (integer sums from 0, so exact); cycle is the engine's field.
  const years = p.endYearsFromBirth - p.startYearsFromBirth
  if (!Number.isInteger(years)) throw new Error(`dump: chara MD ${String(p.key)} has non-integer years ${years}`)
  if (p.cycle === undefined) throw new Error(`dump: chara MD ${String(p.key)} has no cycle`)
  // A zero-length MD still has 12 zero-length ADs (dashas §5.6, ARCHITECTURE "Extension: dashas-ext" chara).
  const kids = levelChildren(p, 'chara')
  const { sign, start_jd, end_jd } = charaSign(p)
  return { sign, cycle: p.cycle, years, start_jd, end_jd, sub: kids.map(charaSign) }
}

function vimshottariChains(r: ChartResult, tree: DashaTree): DumpDashasExt['vimshottari_chains'] {
  const jd = r.time.jdUt
  const eph = seDashaEphemeris(r.settings, null) // as the app's expandDasha channel (src/main/engineHost.ts, no geo)
  return DASHAS_EXT_CHAIN_OFFSETS.map((off) => {
    const at = jd + off * DASHAS_EXT_CHAIN_YEAR_DAYS
    const chain = runningPath(tree, at, r.settings, eph, DASHAS_EXT_CHAIN_DEPTH).map(extPeriod)
    return { offset_years: off, at_jd: at, chain }
  })
}

/** The "dashas-ext" section (ARCHITECTURE "Extension: dashas-ext") of a chart computed with default settings. */
export function dashasExtDump(r: ChartResult, dumpSettings?: unknown): DumpDashasExt {
  const forced = dumpAshtottariForce(dumpSettings)
  const d = r.dashas
  const yogini = d.yogini.periods.map((p) => ({ ...yoginiPeriod(p), sub: levelChildren(p, 'yogini').map(yoginiPeriod) }))
  const applicable = d.ashtottari.applicable ?? null
  const periods =
    applicable === true || forced
      ? d.ashtottari.periods.map((p) => ({ ...extPeriod(p), sub: levelChildren(p, 'ashtottari').map(extPeriod) }))
      : null
  return {
    yogini,
    ashtottari: { applicable, forced, periods },
    chara: d.chara.periods.map(charaMd),
    vimshottari_chains: vimshottariChains(r, d.vimshottari),
  }
}

function dashasExtOrNull(id: string, r: ChartResult, dumpSettings: unknown): DumpDashasExt | null {
  try {
    return dashasExtDump(r, dumpSettings)
  } catch (e) {
    // oracle/dump.py: a section that raises becomes null, with a note on stderr.
    process.stderr.write(`[dump-ts] dashas-ext failed for case ${id}: ${e instanceof Error ? e.message : String(e)}\n`)
    return null
  }
}

// ---------------------------------------------------------------------------------------------------
// ARCHITECTURE "Extension: panchanga-ext". The day panchanga of the chart's civil date at the birth place, read from
// the engine's `dayPanchanga` (the same call the app's Panchanga view makes through the dayPanchanga IPC handler),
// with the chart's settings. Only index/enum mapping happens here. Two contract quantities are not part of the
// DayPanchanga record and are read from the engine's own panchanga APIs instead (no rule is re-derived here):
// `year.year_start_jd` = `yearStart(G)` (PS §13.1, G = civil year of `date`) and `solar_month.sankranti_jd` /
// `next_sankranti_jd` = the start/end of the sidereal Sun-rashi occurrence holding at sr0 (`elementSpanAt`, PS §10),
// on the calendar basis: the element functions use the ayanāṃśa they are given, so this reader passes calSettings
// itself (PS §2.5.3), as `dayPanchanga` does for `sunRashi`.
// ---------------------------------------------------------------------------------------------------

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function spanOut(s: { start: number; end: number }): DumpInterval {
  return { start_jd: s.start, end_jd: s.end }
}

function lordSpanOut(s: { lord: string; start: number; end: number }): DumpLordInterval {
  return { lord: s.lord, start_jd: s.start, end_jd: s.end }
}

/** A day-record choghadiya span (PS §15.5): the engine always sets its quality. */
function choghadiyaOut(s: ChoghadiyaSpan): DumpChoghadiyaInterval {
  return { lord: s.lord, quality: required(s.quality, 'choghadiya quality'), start_jd: s.start, end_jd: s.end }
}

function required<T>(v: T | null | undefined, what: string): T {
  if (v === null || v === undefined) throw new Error(`dump: panchanga-ext ${what} is missing on a non-polar day`)
  return v
}

/** The "panchanga-ext" section (ARCHITECTURE "Extension: panchanga-ext") of a chart computed with default settings. */
export function panchangaExtDump(r: ChartResult): DumpPanchangaExt {
  const dt = r.input.dateTime // the chart's civil (wall-clock) date at the case offset (chart.ts wallTimeAt)
  const date = `${String(dt.year).padStart(4, '0')}-${pad2(dt.month)}-${pad2(dt.day)}`
  // The case's clock is its fixed offset (computeChartForInstant), not the synthetic place's zone.
  const offset = r.input.timeMode === 'fixedOffset' ? (r.time.offsetMinutes ?? undefined) : undefined
  const dp = dayPanchanga(date, r.input.place, r.settings, offset)
  const out: DumpPanchangaExt = {
    date,
    polar: dp.flags.polarUndefined,
    sunrise_jd: dp.sun.sunrise,
    sunset_jd: dp.sun.sunset,
    next_sunrise_jd: dp.sun.nextSunrise,
    vara: null,
    paksha: null,
    masa: null,
    year: null,
    ayana: null,
    ritu: null,
    solar_month: null,
    rahu_kalam: null,
    yamaganda: null,
    gulika_kalam: null,
    abhijit: null,
    horas: null,
    choghadiya: null,
  }
  if (dp.flags.polarUndefined) return out

  const sr0 = required(dp.sun.sunrise, 'sunrise')
  const masa = required(dp.masa, 'masa')
  const am = masa.amanta
  const y = required(dp.year, 'year')
  const ritu = RITU_ORDER.indexOf(required(dp.ritu, 'ritu'))
  if (ritu < 0) throw new Error(`dump: panchanga-ext unknown ritu ${String(dp.ritu)}`)
  const sunSpan = elementSpanAt('sunRashi', sr0, calendarSettings(r.settings))
  if (sunSpan.index !== dp.sunRashi.index) {
    throw new Error(`dump: panchanga-ext Sun rashi at sunrise ${sunSpan.index} != day record ${dp.sunRashi.index}`)
  }
  const chog = required(dp.choghadiya, 'choghadiya')

  out.vara = required(dp.vara, 'vara').index
  out.paksha = required(dp.paksha, 'paksha') === 'shukla' ? 0 : 1
  out.masa = {
    amanta: am.name,
    amanta_adhika: am.adhika,
    kshaya_follows: required(am.kshayaFollows, 'masa.amanta.kshayaFollows'),
    purnimanta: masa.purnimanta.name,
    purnimanta_adhika: masa.purnimanta.adhika,
    amanta_start_jd: required(am.start, 'masa.amanta.start'),
    amanta_end_jd: required(am.end, 'masa.amanta.end'),
  }
  out.year = {
    year_start_jd: yearStart(dt.year, r.settings),
    shaka: y.shaka,
    vikram: y.vsChaitradi,
    vikram_kartikadi: y.vsKartikadi,
    kali: y.kali,
    samvatsara_south: y.samvatsaraSouth,
    samvatsara_north: y.samvatsaraNorth,
    samvatsara_kartikadi: y.samvatsaraKartikadi,
    jovian_running: y.jovianRunning,
  }
  out.ayana = required(dp.ayana, 'ayana') === 'uttarayana' ? 0 : 1
  out.ritu = ritu
  out.solar_month = {
    sun_sign: dp.sunRashi.index,
    sankranti_jd: sunSpan.start,
    next_sankranti_jd: sunSpan.end,
    sankranti_today_jd: dp.sunRashi.sankrantiToday,
  }
  out.rahu_kalam = spanOut(required(dp.rahuKalam, 'rahuKalam'))
  out.yamaganda = spanOut(required(dp.yamaganda, 'yamaganda'))
  out.gulika_kalam = spanOut(required(dp.gulikaKalam, 'gulikaKalam'))
  out.abhijit = dp.abhijit === null ? null : spanOut(dp.abhijit)
  out.horas = dp.horas.map(lordSpanOut)
  out.choghadiya = { day: chog.day.map(choghadiyaOut), night: chog.night.map(choghadiyaOut) }
  return out
}

function strengthExtOrNull(id: string, r: ChartResult): DumpStrengthExt | null {
  try {
    return strengthExtDump(r)
  } catch (e) {
    // oracle/dump.py: a section that raises becomes null, with a note on stderr.
    process.stderr.write(`[dump-ts] strength-ext failed for case ${id}: ${e instanceof Error ? e.message : String(e)}\n`)
    return null
  }
}

function panchangaExtOrNull(id: string, r: ChartResult): DumpPanchangaExt | null {
  try {
    return panchangaExtDump(r)
  } catch (e) {
    // oracle/dump.py: a section that raises becomes null, with a note on stderr.
    process.stderr.write(`[dump-ts] panchanga-ext failed for case ${id}: ${e instanceof Error ? e.message : String(e)}\n`)
    return null
  }
}

/**
 * Canonical dump of a chart computed with default settings (ARCHITECTURE contract). `dumpSettings` is the case's
 * optional `dump_settings` field (ARCHITECTURE "Extension: dashas-ext"; its `calc` patch is applied by the runner
 * before the chart is computed); `kase` is the whole case object for the extension sections.
 */
export function canonicalDump(id: string, r: ChartResult, dumpSettings?: unknown, kase?: Readonly<Record<string, unknown>>): CanonicalDump {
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
    'panchanga-ext': panchangaExtOrNull(id, r),
    ashtakavarga: { bav, sav: [...r.ashtakavarga.sav] },
    shadbala,
    'strength-ext': strengthExtOrNull(id, r),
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
    'dashas-ext': dashasExtOrNull(id, r, dumpSettings),
    ...dumpExtSections({ id, chart: r, dumpSettings, case: kase ?? null }),
  }
}
