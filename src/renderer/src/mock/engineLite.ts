/**
 * MOCK ONLY — a deliberately approximate "engine" so the renderer can be developed and demonstrated in a plain browser
 * before the IPC integration lands. It produces a ChartResult with realistic SHAPE and plausible values (circular-orbit
 * planets, mean Moon/node, simple sunrise), NOT authoritative astronomy. The real values come from src/engine via
 * `window.jyotish`. Chart A of display §13.3 is reproduced exactly (its published longitudes are used verbatim).
 */
import {
  EXALTATION,
  MOOLATRIKONA,
  OWN_SIGNS,
  SIGN_ABBR_EN,
  SIGN_LORD,
  VIMSHOTTARI_ORDER,
  VIMSHOTTARI_YEARS,
  nakshatraLord,
} from '@shared/constants'
import { houseFrom } from '@shared/astro/houseFrom'
import type {
  AshtakavargaResult,
  BhakootExceptionValue,
  BhaveshaHouse,
  BhaveshaResult,
  Gana,
  KootaName,
  KootaPoints,
  KootaScore,
  KujaCancellationExtent,
  KujaCancellationValue,
  KujaDosha,
  KujaResult,
  MatchingSettings,
  MatchResult,
  MoonDosha,
  MoonDoshaAtMoons,
  MoonDoshaException,
  MoonProfile,
  MoonProfileOpen,
  KujaReference,
  Nadi,
  Varna,
  VashyaClass,
  Yoni,
  AvContributor,
  BhavaBalaRow,
  BirthPanchanga,
  BodyPosition,
  CalcSettings,
  ChartInput,
  ChartResult,
  ChartWarning,
  ChoghadiyaSpan,
  DashaSeedCandidate,
  DashaUnavailable,
  GrahaArc,
  KaranaName,
  CombustionInfo,
  CompoundRelation,
  DashaKey,
  DashaPeriod,
  DashaSystem,
  DashaTree,
  DayPanchanga,
  DignityKey,
  GrahaAspect,
  HoraSpan,
  KarakaAssignment,
  KarakaCode,
  NakshatraPosition,
  NaturalRelation,
  PlanetId,
  PointId,
  SevenPlanetId,
  ShadbalaPlanet,
  TaraName,
  TimeResolution,
  TimeSpan,
  TransitBodyState,
  TransitEvent,
  TransitLedger,
  SaturnMerged,
  SaturnMoonSignZones,
  SaturnRaw,
  SaturnZone,
  UnknownTimeAlternative,
  UnknownTimeResult,
  VargaChart,
  VargaKey,
  VargaPointId,
  VargaPosition,
  VimshopakaScheme,
  WeekdayIndex,
  YoginiName,
} from '@shared/types'
import { PLANET_IDS, SECONDARY_SOURCE_VARGA_KEYS, SEVEN_PLANET_IDS } from '@shared/types'

const J2000 = 2451545.0
const D2R = Math.PI / 180

export function norm(x: number): number {
  const y = x % 360
  return y < 0 ? y + 360 : y
}

// ---------------------------------------------------------------------------------------------------
// Approximate positions
// ---------------------------------------------------------------------------------------------------

/** Lahiri-like ayanamsa (linear around J2000; mock). */
export function mockAyanamsa(jd: number): number {
  return 23.857092 + ((jd - J2000) / 365.25) * (50.29 / 3600)
}

const HELIO: Record<'Me' | 'Ve' | 'Ea' | 'Ma' | 'Ju' | 'Sa', { a: number; L0: number; n: number }> = {
  Me: { a: 0.387, L0: 252.251, n: 4.0923344 },
  Ve: { a: 0.723, L0: 181.98, n: 1.6021302 },
  Ea: { a: 1.0, L0: 100.464, n: 0.9856091 },
  Ma: { a: 1.524, L0: 355.433, n: 0.5240208 },
  Ju: { a: 5.203, L0: 34.351, n: 0.0830853 },
  Sa: { a: 9.537, L0: 50.077, n: 0.0334443 },
}

function helio(k: keyof typeof HELIO, d: number): [number, number] {
  const e = HELIO[k]
  const L = (e.L0 + e.n * d) * D2R
  return [e.a * Math.cos(L), e.a * Math.sin(L)]
}

function tropicalLon(p: PlanetId, jd: number): number {
  const d = jd - J2000
  if (p === 'Mo') {
    const Mp = (134.963 + 13.064993 * d) * D2R
    return norm(218.316 + 13.176396 * d + 6.289 * Math.sin(Mp))
  }
  if (p === 'Ra') return norm(125.045 - 0.0529538 * d)
  if (p === 'Ke') return norm(125.045 - 0.0529538 * d + 180)
  const [ex, ey] = helio('Ea', d)
  if (p === 'Su') return norm(Math.atan2(-ey, -ex) / D2R)
  const [px, py] = helio(p as 'Me' | 'Ve' | 'Ma' | 'Ju' | 'Sa', d)
  return norm(Math.atan2(py - ey, px - ex) / D2R)
}

/**
 * The ecliptic latitude of `p` at `jd`: 0 for every body. The mock's orbits are circles in the ecliptic plane and its
 * nodes lie on the ecliptic, so `bodies.<P>.lat` and the unknown-time arcs' `latLo` / `latHi` read this one model.
 */
function mockLat(_p: PlanetId, _jd: number): number {
  return 0
}

function obliquity(jd: number): number {
  return 23.4393 - 0.0000004 * (jd - J2000)
}

function tropicalAsc(jd: number, lat: number, lon: number): { asc: number; mc: number; armc: number } {
  const d = jd - J2000
  const armc = norm(280.46061837 + 360.98564736629 * d + lon)
  const e = obliquity(jd) * D2R
  const r = armc * D2R
  const asc = norm(Math.atan2(Math.cos(r), -(Math.sin(r) * Math.cos(e) + Math.tan(lat * D2R) * Math.sin(e))) / D2R)
  const mc = norm(Math.atan2(Math.sin(r), Math.cos(r) * Math.cos(e)) / D2R)
  return { asc, mc, armc }
}

/** Display §13.3 Chart A (JD 2451545.0, New Delhi), used verbatim so the fixture matches the spec vectors. */
const CHART_A: { jd: number; lat: number; lon: number; ayan: number; asc: number; bodies: Record<PlanetId, number> } = {
  jd: 2451545.0,
  lat: 28.6139,
  lon: 77.209,
  ayan: 23.857092,
  asc: 76.338091,
  bodies: { Su: 256.515696, Mo: 199.470529, Ma: 304.11008, Me: 248.036054, Ju: 1.399865, Ve: 217.712566, Sa: 16.542441, Ra: 101.187424, Ke: 281.187424 },
}

function isChartA(jd: number, lat: number, lon: number): boolean {
  return Math.abs(jd - CHART_A.jd) < 1e-7 && Math.abs(lat - CHART_A.lat) < 1e-4 && Math.abs(lon - CHART_A.lon) < 1e-4
}

export function siderealLon(p: PlanetId, jd: number): number {
  return norm(tropicalLon(p, jd) - mockAyanamsa(jd))
}

// ---------------------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------------------

function nak(lon: number): NakshatraPosition {
  const index = Math.floor((lon * 27) / 360)
  const padaIndex = Math.floor((lon * 108) / 360)
  return { index, pada: (padaIndex % 4) + 1, padaIndex, lord: nakshatraLord(index), fraction: (lon * 27) / 360 - index }
}

function signOf(lon: number): number {
  return Math.floor(lon / 30)
}

function mod12(n: number): number {
  return ((n % 12) + 12) % 12
}

function hashNum(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

const NATURAL: Record<SevenPlanetId, { f: SevenPlanetId[]; e: SevenPlanetId[] }> = {
  Su: { f: ['Mo', 'Ma', 'Ju'], e: ['Ve', 'Sa'] },
  Mo: { f: ['Su', 'Me'], e: [] },
  Ma: { f: ['Su', 'Mo', 'Ju'], e: ['Me'] },
  Me: { f: ['Su', 'Ve'], e: ['Mo'] },
  Ju: { f: ['Su', 'Mo', 'Ma'], e: ['Me', 'Ve'] },
  Ve: { f: ['Me', 'Sa'], e: ['Su', 'Mo'] },
  Sa: { f: ['Me', 'Ve'], e: ['Su', 'Mo', 'Ma'] },
}

function natural(p: SevenPlanetId, q: SevenPlanetId): NaturalRelation {
  if (NATURAL[p].f.includes(q)) return 'friend'
  if (NATURAL[p].e.includes(q)) return 'enemy'
  return 'neutral'
}

// ---------------------------------------------------------------------------------------------------
// Vargas (standard Parashari rules; mock)
// ---------------------------------------------------------------------------------------------------

const VARGA_N: Record<VargaKey, number> = {
  D1: 1, D2: 2, D3: 3, D4: 4, D7: 7, D9: 9, D10: 10, D12: 12, D16: 16, D20: 20, D24: 24, D27: 27, D30: 5, D40: 40, D45: 45, D60: 60,
  D5: 5, D6: 6, D8: 8, D11: 11, D81: 81, D108: 108, D144: 144, D150: 150,
}

export const ALL_VARGAS: readonly VargaKey[] = [
  'D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60',
  'D5', 'D6', 'D8', 'D11', 'D81', 'D108', 'D144', 'D150',
]

function vargaSign(v: VargaKey, lon: number): { sign: number; part: number; lord?: PlanetId } {
  const s = signOf(lon)
  const d = lon - 30 * s
  const odd = s % 2 === 0 // Aries (0) is an odd sign
  const N = VARGA_N[v]
  const p = Math.floor((d * N) / 30)
  const quality = s % 3 // 0 movable, 1 fixed, 2 dual
  switch (v) {
    case 'D1': return { sign: s, part: 0 }
    case 'D2': {
      const first = d < 15
      const sign = odd ? (first ? 4 : 3) : first ? 3 : 4
      return { sign, part: p, lord: sign === 4 ? 'Su' : 'Mo' }
    }
    case 'D3': return { sign: mod12(s + 4 * p), part: p }
    case 'D4': return { sign: mod12(s + 3 * p), part: p }
    case 'D7': return { sign: mod12((odd ? s : s + 6) + p), part: p }
    case 'D9': return { sign: mod12(Math.floor((lon * 9) / 30)), part: p }
    case 'D10': return { sign: mod12((odd ? s : s + 8) + p), part: p }
    case 'D12': return { sign: mod12(s + p), part: p }
    case 'D16': return { sign: mod12([0, 4, 8][quality]! + p), part: p }
    case 'D20': return { sign: mod12([0, 8, 4][quality]! + p), part: p }
    case 'D24': return { sign: mod12((odd ? 4 : 3) + p), part: p }
    case 'D27': return { sign: mod12([0, 3, 6, 9][s % 4]! + p), part: p }
    case 'D30': {
      const segs = odd
        ? [[5, 0, 'Ma'], [10, 10, 'Sa'], [18, 8, 'Ju'], [25, 2, 'Me'], [30, 6, 'Ve']]
        : [[5, 1, 'Ve'], [12, 5, 'Me'], [20, 11, 'Ju'], [25, 9, 'Sa'], [30, 7, 'Ma']]
      const i = segs.findIndex((x) => d < (x[0] as number))
      const seg = segs[i < 0 ? 4 : i] as [number, number, PlanetId]
      return { sign: seg[1], part: i < 0 ? 4 : i, lord: seg[2] }
    }
    case 'D40': return { sign: mod12((odd ? 0 : 6) + p), part: p }
    case 'D45': return { sign: mod12([0, 4, 8][quality]! + p), part: p }
    case 'D60': return { sign: mod12(s + p), part: p }
    default: return { sign: mod12(s * N + p), part: p }
  }
}

function vargaPos(v: VargaKey, lon: number): VargaPosition {
  const r = vargaSign(v, lon)
  const N = VARGA_N[v]
  const d = lon - 30 * signOf(lon)
  const pos: VargaPosition = {
    varga: v,
    method: v === 'D150' ? 'ownSignForward' : VARGA_N[v] > 60 || ['D5', 'D6', 'D8', 'D11'].includes(v) ? 'parivritti' : 'parashara',
    sign: r.sign,
    part: r.part,
    partCount: v === 'D30' ? 5 : N,
    vargaDeg: v === 'D30' ? undefined : norm(d * N) % 30,
  }
  if (r.lord) pos.lord = r.lord
  return pos
}

// ---------------------------------------------------------------------------------------------------
// Dashas
// ---------------------------------------------------------------------------------------------------

const YOGINIS: { name: YoginiName; years: number }[] = [
  { name: 'Mangala', years: 1 }, { name: 'Pingala', years: 2 }, { name: 'Dhanya', years: 3 }, { name: 'Bhramari', years: 4 },
  { name: 'Bhadrika', years: 5 }, { name: 'Ulka', years: 6 }, { name: 'Siddha', years: 7 }, { name: 'Sankata', years: 8 },
]
const ASHT: { lord: PlanetId; years: number }[] = [
  { lord: 'Su', years: 6 }, { lord: 'Mo', years: 15 }, { lord: 'Ma', years: 8 }, { lord: 'Me', years: 17 },
  { lord: 'Sa', years: 10 }, { lord: 'Ju', years: 19 }, { lord: 'Ra', years: 12 }, { lord: 'Ve', years: 21 },
]
/** arc27 groups (dashas §4.2), nakshatra index → [lord index, position in group, group size]. */
const ASHT_GROUPS: number[][] = [[5, 6, 7, 8], [9, 10, 11], [12, 13, 14, 15], [16, 17, 18], [19, 20, 21], [22, 23, 24], [25, 26, 0, 1], [2, 3, 4]]

interface Seq {
  keys: DashaKey[]
  years: number[]
  total: number
}

function seqFor(system: DashaSystem, charaYears?: number[]): Seq {
  if (system === 'vimshottari') return { keys: [...VIMSHOTTARI_ORDER], years: VIMSHOTTARI_ORDER.map((p) => VIMSHOTTARI_YEARS[p]), total: 120 }
  if (system === 'yogini') return { keys: YOGINIS.map((y) => y.name), years: YOGINIS.map((y) => y.years), total: 36 }
  if (system === 'ashtottari') return { keys: ASHT.map((a) => a.lord), years: ASHT.map((a) => a.years), total: 108 }
  const ys = charaYears ?? Array.from({ length: 12 }, () => 1)
  return { keys: Array.from({ length: 12 }, (_, i) => i), years: ys, total: ys.reduce((a, b) => a + b, 0) }
}

function subdivide(parent: DashaPeriod, seq: Seq, jdBirth: number, yd: number, system: DashaSystem): DashaPeriod[] {
  const dur = parent.endJdUt - parent.startJdUt
  const out: DashaPeriod[] = []
  if (system === 'chara') {
    const start = (parent.key as number) + 1
    let t = parent.startJdUt
    for (let i = 0; i < 12; i++) {
      const key = mod12(start + i)
      const end = i === 11 ? parent.endJdUt : parent.startJdUt + (dur * (i + 1)) / 12
      out.push(mkPeriod(system, parent, key, t, end, jdBirth, yd))
      t = end
    }
    return out
  }
  const i0 = seq.keys.indexOf(parent.key)
  let t = parent.startJdUt
  let acc = 0
  for (let i = 0; i < seq.keys.length; i++) {
    const k = (i0 + i) % seq.keys.length
    acc += seq.years[k] as number
    const end = i === seq.keys.length - 1 ? parent.endJdUt : parent.startJdUt + (dur * acc) / seq.total
    out.push(mkPeriod(system, parent, seq.keys[k] as DashaKey, t, end, jdBirth, yd))
    t = end
  }
  return out
}

function mkPeriod(system: DashaSystem, parent: DashaPeriod | null, key: DashaKey, start: number, end: number, jdBirth: number, yd: number): DashaPeriod {
  return {
    system,
    level: parent ? parent.level + 1 : 1,
    key,
    path: parent ? [...parent.path, key] : [key],
    startJdUt: start,
    endJdUt: end,
    beforeBirth: end <= jdBirth,
    startYearsFromBirth: (start - jdBirth) / yd,
    endYearsFromBirth: (end - jdBirth) / yd,
  }
}

function yearDays(s: CalcSettings): number {
  switch (s.dasha.dasha.yearLength) {
    case 'julian': return 365.25
    case 'gregorian': return 365.2425
    case 'tropical': return 365.24219
    case 'savana': return 360
    case 'custom': return s.dasha.dasha.customYearDays
    default: return 365.256363004
  }
}

function buildTree(system: DashaSystem, jdBirth: number, moonLon: number, s: CalcSettings, lagnaSign: number, charaYears: number[]): DashaTree {
  const yd = yearDays(s)
  const n = nak(moonLon)
  const seq = seqFor(system, charaYears)
  let firstIdx: number
  let elapsed = n.fraction
  if (system === 'vimshottari') firstIdx = VIMSHOTTARI_ORDER.indexOf(nakshatraLord(n.index))
  else if (system === 'yogini') {
    const r = (n.index + 1 + 3) % 8
    firstIdx = (r === 0 ? 8 : r) - 1
  } else if (system === 'ashtottari') {
    const g = ASHT_GROUPS.findIndex((grp) => grp.includes(n.index))
    const grp = ASHT_GROUPS[g] ?? [n.index]
    firstIdx = Math.max(0, g)
    elapsed = (grp.indexOf(n.index) + n.fraction) / grp.length
  } else {
    firstIdx = lagnaSign
    elapsed = 0.37
  }
  const maxLevels = system === 'vimshottari' ? s.dasha.vimshottari.levels : system === 'yogini' ? s.dasha.yogini.levels : system === 'ashtottari' ? s.dasha.ashtottari.levels : s.dasha.chara.levels
  const firstYears = seq.years[firstIdx] as number
  let t = jdBirth - elapsed * firstYears * yd
  const limit = jdBirth + s.dasha.dasha.maxAgeYears * yd
  const periods: DashaPeriod[] = []
  let i = firstIdx
  const dir = system === 'chara' && lagnaSign % 2 === 1 ? -1 : 1
  let guard = 0
  while (t < limit && guard++ < 200) {
    const k = system === 'chara' ? mod12(firstIdx + dir * (i - firstIdx)) : i % seq.keys.length
    const years = seq.years[k] as number
    const end = t + years * yd
    const p = mkPeriod(system, null, seq.keys[k] as DashaKey, t, end, jdBirth, yd)
    if (system === 'chara') p.cycle = Math.floor((i - firstIdx) / 12) + 1
    if (maxLevels >= 2) p.children = subdivide(p, seq, jdBirth, yd, system)
    periods.push(p)
    t = end
    i++
  }
  return {
    system,
    yearDays: yd,
    yearLength: s.dasha.dasha.yearLength,
    levelsComputed: Math.min(2, maxLevels),
    maxLevels,
    seedLon: moonLon,
    elapsedAtBirth: elapsed,
    balanceYears: (1 - elapsed) * firstYears,
    periods,
    jdBirthUt: jdBirth,
    warnings: [],
    ...(system === 'ashtottari' ? { applicable: true, applicabilityRule: s.dasha.ashtottari.applicability } : {}),
  }
}

/** Mock of dashas §2.4 lazy expansion. */
export function mockExpandDasha(parent: DashaPeriod, depth: number, jdBirth: number, s: CalcSettings): DashaPeriod[] {
  const yd = yearDays(s)
  const seq = seqFor(parent.system, Array.from({ length: 12 }, () => 1))
  const kids = subdivide(parent, seq, jdBirth, yd, parent.system)
  if (depth > 1) for (const k of kids) k.children = mockExpandDasha(k, depth - 1, jdBirth, s)
  return kids
}

// ---------------------------------------------------------------------------------------------------
// Sunrise and panchanga (mock)
// ---------------------------------------------------------------------------------------------------

/** Approximate sunrise/sunset (UT JD) for the civil day starting at local midnight jdMidnightUt. */
export function mockSunTimes(jdLocalMidnightUt: number, lat: number, lon: number): { rise: number | null; set: number | null } {
  // Local apparent noon ≈ 12:00 UT − lon/15 h (equation of time ignored; mock).
  const n = Math.round(jdLocalMidnightUt + 0.5 + lon / 360)
  const noonUt = n - lon / 360
  const sunTrop = tropicalLon('Su', noonUt)
  const decl = Math.asin(Math.sin(obliquity(noonUt) * D2R) * Math.sin(sunTrop * D2R))
  const cosH = (Math.sin(-0.833 * D2R) - Math.sin(lat * D2R) * Math.sin(decl)) / (Math.cos(lat * D2R) * Math.cos(decl))
  if (cosH > 1 || cosH < -1) return { rise: null, set: null }
  const H = Math.acos(cosH) / D2R
  return { rise: noonUt - H / 360, set: noonUt + H / 360 }
}

function sunMoon(jd: number): { su: number; mo: number } {
  return { su: siderealLon('Su', jd), mo: siderealLon('Mo', jd) }
}

const TITHI_RATE = 12.19
const YOGA_RATE = 14.16
const MOON_RATE = 13.176

function elementSpan(value: number, unit: number, rate: number, jd: number): { index: number; start: number; end: number; frac: number } {
  const index = Math.floor(value / unit)
  const frac = value / unit - index
  return { index, frac, start: jd - (frac * unit) / rate, end: jd + ((1 - frac) * unit) / rate }
}

export function birthPanchanga(jd: number, lat: number, lon: number, tzOffsetMin: number): BirthPanchanga {
  const { su, mo } = sunMoon(jd)
  const localMidnight = Math.floor(jd + tzOffsetMin / 1440 + 0.5) - 0.5 - tzOffsetMin / 1440
  let st = mockSunTimes(localMidnight, lat, lon)
  let srDay = localMidnight
  if (st.rise !== null && jd < st.rise) {
    srDay = localMidnight - 1
    st = mockSunTimes(srDay, lat, lon)
  }
  const next = mockSunTimes(srDay + 1, lat, lon)
  const elong = norm(mo - su)
  const t = elementSpan(elong, 12, TITHI_RATE, jd)
  const nk = elementSpan(mo, 360 / 27, MOON_RATE, jd)
  const y = elementSpan(norm(mo + su), 360 / 27, YOGA_RATE, jd)
  const k = elementSpan(elong, 6, TITHI_RATE, jd)
  const tithi1 = t.index + 1
  const civil = Math.floor(jd + tzOffsetMin / 1440 + 1.5) % 7
  const vedic = st.rise !== null ? Math.floor(st.rise + tzOffsetMin / 1440 + 1.5) % 7 : civil
  const sunSign = signOf(su)
  const masaName = (sunSign + 1) % 12
  const year = new Date((jd - 2440587.5) * 86400000).getUTCFullYear()
  return {
    sun: { sunrise: st.rise, sunset: st.set, nextSunrise: next.rise, definition: 'hinduGeometric' },
    vara: st.rise === null ? null : { index: vedic, lord: (['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa'] as const)[vedic] ?? 'Su', civilWeekday: civil, differsFromCivil: civil !== vedic },
    tithi: { index: t.index, start: t.start, end: t.end, paksha: tithi1 <= 15 ? 'shukla' : 'krishna', numberInPaksha: ((tithi1 - 1) % 15) + 1, elapsedFraction: t.frac },
    nakshatra: { index: nk.index, start: nk.start, end: nk.end, pada: Math.floor(nk.frac * 4) + 1, lord: nakshatraLord(nk.index), elapsedFraction: nk.frac },
    yoga: { index: y.index, start: y.start, end: y.end, elapsedFraction: y.frac },
    karana: { index: k.index, name: mockKaranaName(k.index), start: k.start, end: k.end, elapsedFraction: k.frac },
    moonSign: signOf(mo),
    sunSign,
    paksha: tithi1 <= 15 ? 'shukla' : 'krishna',
    masa: { amanta: { name: masaName, adhika: false }, purnimanta: { name: tithi1 > 15 ? (masaName + 1) % 12 : masaName, adhika: false } },
    year: { shaka: year - 78, vsChaitradi: year + 57, vsKartikadi: year + 56, kali: year + 3101, samvatsaraSouth: (year - 78 + 11) % 60, samvatsaraNorth: (year + 9) % 60, samvatsaraKartikadi: (year + 56 + 8) % 60, jovianRunning: (year + 9) % 60 },
    ayana: su >= 270 || su < 90 ? 'uttarayana' : 'dakshinayana',
    ritu: (['Vasanta', 'Grishma', 'Varsha', 'Sharad', 'Hemanta', 'Shishira'] as const)[Math.floor(masaName / 2)] ?? 'Vasanta',
    dayNight: st.rise === null || st.set === null ? null : jd >= st.rise && jd < st.set ? 'day' : 'night',
  }
}

const CHALDEAN: SevenPlanetId[] = ['Sa', 'Ju', 'Ma', 'Su', 'Ve', 'Me', 'Mo']
const WEEKDAY_LORD: SevenPlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa']
/**
 * The choghaḍiyā of each lord with its quality (panchanga §15.5; the engine's `CHOGHADIYA`, panchangaPeriods.ts), so a
 * mock day's spans carry `quality` as the engine's do (INT-R w2a item 12: the mock's had names only, and the Pañcāṅga
 * view's quality marks read nothing under `npm run dev:mock`).
 */
const CHOG: Record<SevenPlanetId, Pick<ChoghadiyaSpan, 'name' | 'quality'>> = {
  Su: { name: 'Udveg', quality: 'unfavourable' },
  Mo: { name: 'Amrit', quality: 'favourable' },
  Ma: { name: 'Rog', quality: 'unfavourable' },
  Me: { name: 'Labh', quality: 'favourable' },
  Ju: { name: 'Shubh', quality: 'favourable' },
  Ve: { name: 'Chal', quality: 'neutral' },
  Sa: { name: 'Kaal', quality: 'unfavourable' },
}
const KALAM: number[][] = [[8, 5, 7], [2, 4, 6], [7, 3, 5], [5, 2, 4], [6, 1, 3], [4, 7, 2], [3, 6, 1]]

const MOVABLE_KARANA: readonly KaranaName[] = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti']
/** Mock karana name for 0-based slot index (default fixed order, panchanga §6). */
function mockKaranaName(index0: number): KaranaName {
  const slot = index0 + 1
  if (slot === 1) return 'Kimstughna'
  if (slot === 58) return 'Shakuni'
  if (slot === 59) return 'Chatushpada'
  if (slot === 60) return 'Naga'
  return MOVABLE_KARANA[(slot - 2) % 7] ?? 'Bava'
}

function spansBetween(unit: number, valueAt: (jd: number) => number, rate: number, from: number, to: number, mod: number): { index: number; start: number; end: number }[] {
  const out: { index: number; start: number; end: number }[] = []
  let jd = from
  let guard = 0
  while (jd < to && guard++ < 10) {
    const e = elementSpan(valueAt(jd), unit, rate, jd)
    out.push({ index: e.index % mod, start: e.start, end: e.end })
    jd = e.end + 1e-6
  }
  return out
}

/**
 * The names a day record's §15.0.2 `SUNRISE_POLAR` gives the items it does not compute, by key in the table's order,
 * and the events it lacks (engine/panchangaPeriods `UNAVAILABLE_TEXT`, `MISSING_TEXT`): the mock's records say what
 * they do not compute in the engine's words, order and data (W4: never "undefined", no renderer copy of its own;
 * test/ui/shell.test.ts and test/ui/mock-api.test.ts compare the two). The mock's Sun has a date's sunrise and sunset
 * together or neither, and E5 finds a previous night before every sunrise (it reads back past a polar night), so the
 * previous sunrise and sunset are never missing here.
 */
const UNAVAILABLE_TEXT = {
  vara: 'the vāra',
  rahuKalam: 'Rāhu kāla',
  yamaganda: 'Yamagaṇḍa',
  gulikaKalam: 'Gulika kāla',
  abhijit: 'Abhijit',
  dayMuhurtas: 'the day muhūrtas',
  nightMuhurtas: 'the night muhūrtas',
  dayHoras: 'the day horās',
  nightHoras: 'the night horās',
  dayChoghadiya: 'the day Choghaḍiyā',
  nightChoghadiya: 'the night Choghaḍiyā',
  durmuhurta: 'Durmuhūrta',
  nishita: 'Niśītha',
  brahmaMuhurta: 'Brāhma muhūrta',
  dinamana: 'the day length',
  ratrimana: 'the night length',
  horaFollowing: "the next day's first horā",
  choghadiyaFollowing: "the next day's first Choghaḍiyā",
  udaya: 'the values at sunrise',
  kshayaVriddhi: 'the kṣaya/vṛddhi tags',
} as const
type DayItemKey = keyof typeof UNAVAILABLE_TEXT
const MISSING_TEXT = { sunrise: 'sunrise', sunset: 'sunset', nextSunrise: 'next sunrise' } as const
type DayEvent = keyof typeof MISSING_TEXT

/** The halves of the day each vāra's durmuhūrtas fall in (panchanga §15.6, the engine's `DURMUHURTA_TABLE`; 0 = Sunday). */
const DURMUHURTA_HALVES: readonly (readonly ('day' | 'night')[])[] = [['day'], ['day', 'day'], ['day', 'night'], ['day'], ['day', 'day'], ['day', 'day'], ['day', 'day']]

/** "a", "a and b", "a, b and c" (the engine's `listText`). */
function andList(items: readonly string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]!}`
}

/**
 * panchanga §15.0.2: the keys of what a mock record does not compute, in the table's order (the engine's
 * `unavailable`), from DAY (sunrise and sunset), NIGHT (DAY and the next sunrise) and the vāra. The previous night
 * exists exactly when the sunrise does (above), so Brāhma muhūrta goes with the sunrise.
 */
function mockUnavailable(sr0: number | null, DAY: boolean, NIGHT: boolean, vara: number | null, s: CalcSettings): DayItemKey[] {
  const out: DayItemKey[] = []
  const add = (cond: boolean, ...keys: DayItemKey[]): void => {
    if (cond) out.push(...keys)
  }
  const chog = s.panchanga.choghadiya.enabled
  const equal = s.panchanga.hora.system === 'equal60'
  const durmuhurta = vara !== null && (DURMUHURTA_HALVES[vara] ?? []).every((h) => (h === 'day' ? DAY : NIGHT))
  add(vara === null, 'vara')
  add(!DAY, 'rahuKalam', 'yamaganda', 'gulikaKalam', 'abhijit', 'dayMuhurtas')
  add(!NIGHT, 'nightMuhurtas')
  add(!DAY, 'dayHoras')
  add(!equal && !NIGHT, 'nightHoras')
  add(chog && !DAY, 'dayChoghadiya')
  add(chog && !NIGHT, 'nightChoghadiya')
  add(!durmuhurta, 'durmuhurta')
  add(!NIGHT, 'nishita')
  add(sr0 === null, 'brahmaMuhurta')
  add(!DAY, 'dinamana')
  add(!NIGHT, 'ratrimana')
  add(!(equal ? DAY : NIGHT), 'horaFollowing')
  add(chog && !NIGHT, 'choghadiyaFollowing')
  add(sr0 === null, 'udaya')
  add(!NIGHT, 'kshayaVriddhi')
  return out
}

/**
 * The engine's §15.0.2 `SUNRISE_POLAR` of a day record (engine/panchangaPeriods `polarWarning`): "No <missing> at this
 * place for <date>: <items> are not computed.", or, for the record of a date whose sunrise is still to come at an
 * instant that lies in no Vedic day (§15.14 second branch), the sentence that says so, with that sunrise in `data`.
 */
function mockPolarWarning(date: string, missing: readonly DayEvent[], unavailable: readonly DayItemKey[], dateSunrise: number | null): ChartWarning {
  const items = `${andList(unavailable.map((k) => UNAVAILABLE_TEXT[k]))} ${unavailable.length === 1 ? 'is' : 'are'} not computed`
  const data: NonNullable<ChartWarning['data']> = { missing: missing.join(','), unavailable: unavailable.join(',') }
  let message = `${missing.length > 0 ? `No ${andList(missing.map((m) => MISSING_TEXT[m]))}` : 'Polar day or night'} at this place for ${date}: ${items}.`
  if (dateSunrise !== null) {
    message = `At this place no Vedic day is running at this instant, which is before the sunrise that begins the Vedic day of ${date}: ${items}.`
    data['dateSunrise'] = dateSunrise
  }
  return { code: 'SUNRISE_POLAR', severity: 'warning', message, source: 'panchanga §15.0.2; astro-core §6.4', data }
}

/**
 * The day window W of a mock day record (panchanga §15.0.3), from the record's own sunrises: [sunrise, next sunrise);
 * [sunrise, sunrise + 1 d) without a next sunrise; local mean midnight to local mean midnight (`jd0` = the date's 0h UT
 * − λ/360; the mock has no date-line shift, k = 0) on a date the record gives no sunrise.
 */
export function mockDayWindow(date: string, lon: number, sunrise: number | null, nextSunrise: number | null): TimeSpan {
  if (sunrise !== null) return { start: sunrise, end: nextSunrise ?? sunrise + 1 }
  const [Y, M, D] = date.split('-').map(Number) as [number, number, number]
  const jd0 = Date.UTC(Y, M - 1, D) / 86400000 + 2440587.5 - lon / 360
  return { start: jd0, end: jd0 + 1 }
}

/**
 * A mock day record (panchanga §15–§16), built as the engine builds one: the element lists over the day window W
 * (§15.0.3), and each item only where §15.0.2 defines it. The vāra and the values at sunrise need the sunrise; the
 * kālas, Abhijit and the day muhūrtas, horās and Choghaḍiyā need the sunset too (DAY); the night halves, Niśītha and
 * the kṣaya/vṛddhi tags need the next sunrise as well (NIGHT). The last sunrise before the polar night (Tromsø
 * 2026-11-26 on the mock's Sun) is therefore a record of its own, its window [sunrise, sunrise + 1 d), its
 * `SUNRISE_POLAR` naming the next sunrise; a date without a sunrise runs from local mean midnight.
 *
 * `beforeSunrise` (§15.14 second branch): the record of the date for an instant before its sunrise that lies in no
 * Vedic day (the first sunrise after the polar night), its sunrise treated as none.
 */
export function mockDayPanchanga(date: string, place: ChartInput['place'], tzOffsetMin: number, s: CalcSettings, opts: { beforeSunrise?: boolean } = {}): DayPanchanga {
  const [Y, M, D] = date.split('-').map(Number) as [number, number, number]
  const midnightUt = Date.UTC(Y, M - 1, D) / 86400000 + 2440587.5 - tzOffsetMin / 1440
  const st = mockSunTimes(midnightUt, place.lat, place.lon)
  const nx = mockSunTimes(midnightUt + 1, place.lat, place.lon)
  const dateSunrise = opts.beforeSunrise === true ? st.rise : null
  const sr0 = dateSunrise === null ? st.rise : null
  const ss0 = sr0 === null ? null : st.set
  const sr1 = sr0 === null ? null : nx.rise
  const W = mockDayWindow(date, place.lon, sr0, sr1)
  // DAY and NIGHT (§15.0.2), each with the lengths it gives.
  const day = sr0 !== null && ss0 !== null ? { sr0, ss0, D: ss0 - sr0 } : null
  const night = day !== null && sr1 !== null ? { ss0: day.ss0, N: sr1 - day.ss0 } : null
  const vara = sr0 === null ? null : Math.floor(sr0 + tzOffsetMin / 1440 + 1.5) % 7
  const unavailable = mockUnavailable(sr0, day !== null, night !== null, vara, s)
  const missing: DayEvent[] = sr0 === null ? ['sunrise'] : [...(ss0 === null ? ['sunset' as const] : []), ...(sr1 === null ? ['nextSunrise' as const] : [])]
  const warnings: ChartWarning[] = [{ code: 'UNVERIFIED_RULE', severity: 'info', message: 'Mock pañcāṅga (renderer preview data, not engine output).', source: 'renderer mock' }]
  if (unavailable.length > 0) warnings.push(mockPolarWarning(date, missing, unavailable, dateSunrise))

  // §15.0.3: the lists over W; `pastNextSunrise` on the entry that reaches W's end, kṣaya only between two sunrises.
  const tags = (x: { start: number; end: number }): { pastNextSunrise: boolean; kshaya: boolean } => ({
    pastNextSunrise: x.end >= W.end,
    kshaya: sr0 !== null && sr1 !== null && x.start > sr0 && x.end <= sr1,
  })
  const elong = (jd: number): number => norm(siderealLon('Mo', jd) - siderealLon('Su', jd))
  const tithi = spansBetween(12, elong, TITHI_RATE, W.start, W.end, 30).map((x) => ({
    ...x, ...tags(x), paksha: (x.index < 15 ? 'shukla' : 'krishna') as 'shukla' | 'krishna', numberInPaksha: (x.index % 15) + 1,
  }))
  const nakshatra = spansBetween(360 / 27, (jd) => siderealLon('Mo', jd), MOON_RATE, W.start, W.end, 27).map((x) => ({
    ...x, ...tags(x), lord: nakshatraLord(x.index),
    padaEnds: [1, 2, 3, 4].map((q) => x.start + ((x.end - x.start) * q) / 4),
  }))
  const yoga = spansBetween(360 / 27, (jd) => norm(siderealLon('Mo', jd) + siderealLon('Su', jd)), YOGA_RATE, W.start, W.end, 27).map((x) => ({ ...x, ...tags(x) }))
  const karana = spansBetween(6, elong, TITHI_RATE, W.start, W.end, 60).map((x) => ({ ...x, name: mockKaranaName(x.index), ...tags(x) }))
  const moonW = siderealLon('Mo', W.start)

  // The values at sunrise (§15.0.2 `udaya`).
  const udaya = sr0 === null ? null : (() => {
    const moonAt = siderealLon('Mo', sr0)
    const sunAt = siderealLon('Su', sr0)
    const masaName = (signOf(sunAt) + 1) % 12
    const tithiAt = (tithi[0]?.index ?? 0) + 1
    return {
      moonSignAtSunrise: signOf(moonAt), sunSignAtSunrise: signOf(sunAt),
      masa: { amanta: { name: masaName, adhika: false }, purnimanta: { name: tithiAt > 15 ? (masaName + 1) % 12 : masaName, adhika: false } },
      paksha: tithiAt <= 15 ? ('shukla' as const) : ('krishna' as const),
      year: { shaka: Y - 78, vsChaitradi: Y + 57, vsKartikadi: Y + 56, kali: Y + 3101, samvatsaraSouth: (Y - 78 + 11) % 60, samvatsaraNorth: (Y + 9) % 60, samvatsaraKartikadi: (Y + 56 + 8) % 60, jovianRunning: (Y + 9) % 60 },
      ayana: sunAt >= 270 || sunAt < 90 ? ('uttarayana' as const) : ('dakshinayana' as const),
      ritu: (['Vasanta', 'Grishma', 'Varsha', 'Sharad', 'Hemanta', 'Shishira'] as const)[Math.floor(masaName / 2)] ?? 'Vasanta',
    }
  })()

  // DAY and NIGHT divisions (§15.1–§15.5), each only where its events exist.
  const kal = vara === null ? null : (KALAM[vara] as number[])
  const part = (d: NonNullable<typeof day>, p: number): TimeSpan => ({ start: d.sr0 + ((p - 1) * d.D) / 8, end: d.sr0 + (p * d.D) / 8 })
  const k0 = vara === null ? 0 : CHALDEAN.indexOf(WEEKDAY_LORD[vara] as SevenPlanetId)
  const lordAt = (i: number): SevenPlanetId => CHALDEAN[(k0 + i) % 7] as SevenPlanetId
  const horas: HoraSpan[] =
    day === null
      ? []
      : s.panchanga.hora.system === 'equal60'
        ? Array.from({ length: 24 }, (_, i) => ({ lord: lordAt(i), start: day.sr0 + i / 24, end: day.sr0 + (i + 1) / 24 }))
        : [
            ...Array.from({ length: 12 }, (_, i) => ({ lord: lordAt(i), start: day.sr0 + (i * day.D) / 12, end: day.sr0 + ((i + 1) * day.D) / 12 })),
            ...(night === null ? [] : Array.from({ length: 12 }, (_, i) => ({ lord: lordAt(12 + i), start: night.ss0 + (i * night.N) / 12, end: night.ss0 + ((i + 1) * night.N) / 12 }))),
          ]
  const chog = (lord: SevenPlanetId, start: number, end: number): ChoghadiyaSpan => ({ lord, ...CHOG[lord], start, end })
  return {
    date, place, civilOffset: { minutes: tzOffsetMin, birthplaceLmt: false }, sunriseDefinition: s.core.sunrise.definition, ayanamsaMode: s.core.ayanamsa.mode,
    window: W,
    sun: { sunrise: sr0, sunset: ss0, nextSunrise: sr1, definition: s.core.sunrise.definition },
    moonSignAtSunrise: udaya?.moonSignAtSunrise ?? null, sunSignAtSunrise: udaya?.sunSignAtSunrise ?? null,
    vara: vara === null ? null : { index: vara, lord: WEEKDAY_LORD[vara] as SevenPlanetId },
    tithi, udayaTithi: sr0 === null ? null : (tithi[0]?.index ?? null), tithiVriddhi: false,
    nakshatra, udayaNakshatra: sr0 === null ? null : (nakshatra[0]?.index ?? null), nakshatraVriddhi: false,
    yoga, udayaYoga: sr0 === null ? null : (yoga[0]?.index ?? null), yogaVriddhi: false, karana,
    moonRashi: [{ index: signOf(moonW), end: W.start + (30 - (moonW % 30)) / MOON_RATE }],
    sunRashi: { index: signOf(siderealLon('Su', W.start)), sankrantiToday: null },
    masa: udaya?.masa ?? null, paksha: udaya?.paksha ?? null, year: udaya?.year ?? null, ayana: udaya?.ayana ?? null, ritu: udaya?.ritu ?? null,
    rahuKalam: day && kal ? part(day, kal[0] as number) : null,
    yamaganda: day && kal ? part(day, kal[1] as number) : null,
    gulikaKalam: day && kal ? part(day, kal[2] as number) : null,
    abhijit: day === null || (vara === 3 && s.panchanga.abhijit.wednesday === 'none') ? null : { start: day.sr0 + (7 * day.D) / 15, end: day.sr0 + (8 * day.D) / 15 },
    muhurtas:
      day === null
        ? null
        : {
            day: Array.from({ length: 15 }, (_, i) => ({ start: day.sr0 + (i * day.D) / 15, end: day.sr0 + ((i + 1) * day.D) / 15 })),
            night: night === null ? [] : Array.from({ length: 15 }, (_, i) => ({ start: night.ss0 + (i * night.N) / 15, end: night.ss0 + ((i + 1) * night.N) / 15 })),
          },
    horas,
    choghadiya:
      s.panchanga.choghadiya.enabled && day !== null && vara !== null
        ? {
            day: Array.from({ length: 8 }, (_, j) => chog(WEEKDAY_LORD[(vara + 5 * j) % 7] as SevenPlanetId, day.sr0 + (j * day.D) / 8, day.sr0 + ((j + 1) * day.D) / 8)),
            night: night === null ? [] : Array.from({ length: 8 }, (_, j) => chog(WEEKDAY_LORD[(vara + 4 + 4 * j) % 7] as SevenPlanetId, night.ss0 + (j * night.N) / 8, night.ss0 + ((j + 1) * night.N) / 8)),
          }
        : null,
    flags: unavailable.length > 0 ? { nearBoundary: [], polarUndefined: true, unavailable } : { nearBoundary: [], polarUndefined: false },
    warnings,
  }
}

// ---------------------------------------------------------------------------------------------------
// Ashtakavarga (mock with the correct contributor counts so the §8.4 invariants hold)
// ---------------------------------------------------------------------------------------------------

const AV_COUNTS: Record<SevenPlanetId, Record<AvContributor, number>> = {
  Su: { Su: 8, Mo: 4, Ma: 8, Me: 7, Ju: 4, Ve: 3, Sa: 8, As: 6 },
  Mo: { Su: 6, Mo: 6, Ma: 7, Me: 8, Ju: 7, Ve: 7, Sa: 4, As: 4 },
  Ma: { Su: 5, Mo: 3, Ma: 7, Me: 4, Ju: 4, Ve: 4, Sa: 7, As: 5 },
  Me: { Su: 5, Mo: 6, Ma: 8, Me: 8, Ju: 4, Ve: 8, Sa: 8, As: 7 },
  Ju: { Su: 9, Mo: 5, Ma: 7, Me: 8, Ju: 8, Ve: 6, Sa: 4, As: 9 },
  Ve: { Su: 3, Mo: 9, Ma: 6, Me: 5, Ju: 5, Ve: 9, Sa: 7, As: 8 },
  Sa: { Su: 7, Mo: 3, Ma: 6, Me: 6, Ju: 4, Ve: 3, Sa: 4, As: 6 },
}
const SUN_SUN = [1, 2, 4, 7, 8, 9, 10, 11]
const CONTRIBS: AvContributor[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'As']

function houses(target: SevenPlanetId, c: AvContributor): number[] {
  const k = AV_COUNTS[target][c]
  if (target === 'Su' && (c === 'Su' || c === 'Ma' || c === 'Sa')) return SUN_SUN
  const order = Array.from({ length: 12 }, (_, i) => i + 1).sort((a, b) => hashNum(`${target}${c}${a}`) - hashNum(`${target}${c}${b}`))
  return order.slice(0, k).sort((a, b) => a - b)
}

type AvShodhana = CalcSettings['strength']['ashtakavarga']
type TraceRecord = NonNullable<AshtakavargaResult['shodhanaTrace']>[string][number]
interface PairSign { branch: string; after: number }

/** strength §A4 on one trine (BPHS 67.1–5), with its IR-AV §3.2 branch: the engine's rule (ashtakavarga.ts `trikonaTrine`). */
function trikonaTrine(v: readonly number[], twoZerosRule: AvShodhana['trikona']['twoZerosRule']): { branch: string; after: number[] } {
  const zeros = v.filter((x) => x === 0).length
  if (zeros === 2) return twoZerosRule === 'zeroThird' ? { branch: 'twoZerosToZero', after: [0, 0, 0] } : { branch: 'twoZerosKept', after: [...v] }
  if (zeros > 0) return { branch: 'zero', after: [...v] }
  if (v[0] === v[1] && v[1] === v[2]) return { branch: 'allEqual', after: [0, 0, 0] }
  const m = Math.min(...v)
  return { branch: 'subtractSmallest', after: v.map((x) => x - m) }
}

/** strength §A5 on one pair of signs (BPHS 68.1–5), with each sign's IR-AV §3.3 branch: the engine's `ekadhipatyaPair`. */
function ekadhipatyaPair(ra: number, rb: number, oa: boolean, ob: boolean, e: AvShodhana['ekadhipatya']): [PairSign, PairSign] {
  const both = (branch: string, va: number, vb: number): [PairSign, PairSign] => [{ branch, after: va }, { branch, after: vb }]
  if (ra === 0 || rb === 0) return both('zero', ra, rb)
  if (oa && ob) return both('bothOccupied', ra, rb)
  if (!oa && !ob) return ra === rb ? both('bothEmptyEqual', 0, 0) : both('bothEmptyUnequal', Math.min(ra, rb), Math.min(ra, rb))
  const ro = oa ? ra : rb
  const re = oa ? rb : ra
  let empty: PairSign
  if (re < ro) empty = { branch: 'emptySmaller', after: 0 }
  else if (re === ro) empty = e.equalOneOccupied === 'emptyToZero' ? { branch: 'emptyEqualToZero', after: 0 } : { branch: 'emptyEqualKept', after: re }
  else empty = e.emptyGreaterRule === 'makeEqual' ? { branch: 'emptyGreaterMadeEqual', after: ro } : { branch: 'emptyGreaterReduced', after: re - ro }
  const kept: PairSign = { branch: 'occupiedKept', after: ro }
  return oa ? [kept, empty] : [empty, kept]
}

/** strength §A5: the five pairs with a common lord (Ma, Ve, Me, Ju, Sa); Karka and Siṃha are never touched. */
const EKADHIPATYA_PAIRS: readonly (readonly [number, number])[] = [[0, 7], [1, 6], [2, 5], [8, 11], [9, 10]]

/** strength §A5 `ekadhipatya.occupants`: the seven grahas, plus the Lagna and the nodes as the setting says. */
function occupiedSigns(signs: Record<AvContributor | 'Ra' | 'Ke', number>, occupants: AvShodhana['ekadhipatya']['occupants']): boolean[] {
  const occ = Array<boolean>(12).fill(false)
  for (const p of SEVEN_PLANET_IDS) occ[mod12(signs[p])] = true
  if (occupants === 'planetsLagnaNodes' || occupants === 'planetsLagna') occ[mod12(signs.As)] = true
  if (occupants === 'planetsLagnaNodes' || occupants === 'planetsNodes') for (const n of ['Ra', 'Ke'] as const) occ[mod12(signs[n])] = true
  return occ
}

function ekadhipatyaRow(row: readonly number[], occupied: readonly boolean[], e: AvShodhana['ekadhipatya']): { row: number[]; branch: string[] } {
  const r = [...row]
  const branch = Array<string>(12).fill('oneLord')
  for (const [a, b] of EKADHIPATYA_PAIRS) {
    const [pa, pb] = ekadhipatyaPair(row[a] ?? 0, row[b] ?? 0, occupied[a] === true, occupied[b] === true, e)
    r[a] = pa.after
    r[b] = pb.after
    branch[a] = pa.branch
    branch[b] = pb.branch
  }
  return { row: r, branch }
}

/**
 * The two śodhanas of every target (strength §A4, §A5) and their trace (IR-AV §3), by the engine's rules on the mock's
 * own BAV rows, so the preview's Śodhana account reads as the app's does: each record's before and after are the rows
 * the result gives, and under an occupants setting that counts the nodes both signs of a pair whose branch or value
 * differs without them carry `nodes` (§3.4).
 */
function shodhana(
  bav: AshtakavargaResult['bav'],
  signs: Record<AvContributor | 'Ra' | 'Ke', number>,
  av: AvShodhana,
): { trikona: AshtakavargaResult['trikona']; ekadhipatya: AshtakavargaResult['ekadhipatya']; trace: NonNullable<AshtakavargaResult['shodhanaTrace']> } {
  const occupied = occupiedSigns(signs, av.ekadhipatya.occupants)
  const nodeFree = av.ekadhipatya.occupants === 'planetsLagnaNodes' ? 'planetsLagna' : av.ekadhipatya.occupants === 'planetsNodes' ? 'planetsOnly' : null
  const occNodeFree = nodeFree === null ? null : occupiedSigns(signs, nodeFree)
  const trikona = {} as AshtakavargaResult['trikona']
  const ekadhipatya = {} as AshtakavargaResult['ekadhipatya']
  const trace: NonNullable<AshtakavargaResult['shodhanaTrace']> = {}
  for (const t of SEVEN_PLANET_IDS) {
    const raw = bav[t]
    const tri = [...raw]
    const triBranch = Array<string>(12)
    for (let g = 0; g < 4; g++) {
      const idx = [g, g + 4, g + 8]
      const r = trikonaTrine(idx.map((i) => raw[i] ?? 0), av.trikona.twoZerosRule)
      idx.forEach((i, k) => {
        tri[i] = r.after[k] ?? 0
        triBranch[i] = r.branch
      })
    }
    const eka = ekadhipatyaRow(tri, occupied, av.ekadhipatya)
    trikona[t] = tri
    ekadhipatya[t] = eka.row
    const records: TraceRecord[] = Array.from({ length: 12 }, (_, s) => ({
      sign: s,
      trikona: { branch: triBranch[s] ?? '', before: raw[s] ?? 0, after: tri[s] ?? 0 },
      ekadhipatya: { branch: eka.branch[s] ?? '', before: tri[s] ?? 0, after: eka.row[s] ?? 0 },
    }))
    if (occNodeFree !== null) {
      const alt = ekadhipatyaRow(tri, occNodeFree, av.ekadhipatya)
      for (const [a, b] of EKADHIPATYA_PAIRS) {
        const differs = (s: number): boolean => alt.branch[s] !== eka.branch[s] || alt.row[s] !== eka.row[s]
        if (!differs(a) && !differs(b)) continue
        const counted = (['Ra', 'Ke'] as const).filter((n) => mod12(signs[n]) === a || mod12(signs[n]) === b)
        for (const s of [a, b]) {
          const rec = records[s]
          if (rec !== undefined) rec.ekadhipatya.nodes = { counted: [...counted], branch: alt.branch[s] ?? '', after: alt.row[s] ?? 0 }
        }
      }
    }
    trace[t] = records
  }
  return { trikona, ekadhipatya, trace }
}

/**
 * IR-AV §4.1 `bavOffsetsHold` (ruling C92), the engine's `bavOffsetsHoldOf`: every list of `table` is integers in 1…12,
 * strictly ascending, and every cell of `prastara` is exactly 1 where the house over its sign, counted from the
 * contributor's sign (the Lagna's for `As`), is listed and exactly 0 elsewhere. Read from the fields as returned, so a
 * missing list or any disagreement between them, or with the signs, makes it false. The house is counted by GO6's
 * `houseFrom`, as the engine counts it, so a sign outside 0…11 throws its RangeError (IR-AV §11).
 */
export function mockBavOffsetsHold(
  prastara: AshtakavargaResult['prastara'],
  table: Readonly<Record<string, Readonly<Record<string, readonly number[]>>>>,
  signs: Readonly<Record<AvContributor, number>>,
): boolean {
  return SEVEN_PLANET_IDS.every((t) =>
    CONTRIBS.every((c) => {
      const hs = table[t]?.[c]
      if (hs === undefined || !hs.every((h, i) => Number.isInteger(h) && h >= 1 && h <= 12 && (i === 0 || h > (hs[i - 1] ?? 0)))) return false
      const row = prastara[t][c]
      return Array.from({ length: 12 }, (_, s) => s).every((s) => row[s] === (hs.includes(houseFrom(s, signs[c])) ? 1 : 0))
    }),
  )
}

/**
 * The mock's Aṣṭakavarga. `trace` (IR-AV §3.5, §8): the śodhana trace only when the birth time is known, as the engine
 * gives it (the unknown-time state walk asks for none).
 */
function ashtakavarga(signs: Record<AvContributor | 'Ra' | 'Ke', number>, s: CalcSettings, trace: boolean): AshtakavargaResult {
  const prastara = {} as AshtakavargaResult['prastara']
  const bav = {} as AshtakavargaResult['bav']
  for (const t of SEVEN_PLANET_IDS) {
    const rows = {} as Record<AvContributor, number[]>
    for (const c of CONTRIBS) {
      const row = Array<number>(12).fill(0)
      for (const h of houses(t, c)) row[mod12(signs[c] + h - 1)] = 1
      rows[c] = row
    }
    prastara[t] = rows
    bav[t] = Array.from({ length: 12 }, (_, i) => CONTRIBS.reduce((a, c) => a + (rows[c][i] ?? 0), 0))
  }
  const sav = Array.from({ length: 12 }, (_, i) => SEVEN_PLANET_IDS.reduce((a, p) => a + (bav[p][i] ?? 0), 0))
  const sh = shodhana(bav, signs, s.strength.ashtakavarga)
  const { trikona, ekadhipatya } = sh
  const RASI_M = [7, 10, 8, 4, 10, s.strength.ashtakavarga.rasiMultiplier.virgo, 7, 8, 9, s.strength.ashtakavarga.rasiMultiplier.capricorn, 11, 12]
  const GRAHA_M: Record<SevenPlanetId, number> = { Su: 5, Mo: 5, Ma: 8, Me: 5, Ju: 10, Ve: 7, Sa: 5 }
  const pinda = {} as AshtakavargaResult['pinda']
  for (const p of SEVEN_PLANET_IDS) {
    const row = ekadhipatya[p]
    const rasi = row.reduce((a, v, i) => a + v * (RASI_M[i] ?? 0), 0)
    const graha = SEVEN_PLANET_IDS.reduce((a, q) => a + (row[signs[q]] ?? 0) * GRAHA_M[q], 0)
    pinda[p] = { rasi, graha, shodhya: rasi + graha }
  }
  // AV3 (IR-AV §4, §4.1): the mock's own house table, which rotated by its signs gives its `prastara`, and the flag
  // that says so, read from the two as returned (IC §7.3)
  const table: Record<string, Record<string, number[]>> = {}
  for (const t of SEVEN_PLANET_IDS) table[t] = Object.fromEntries(CONTRIBS.map((c) => [c, [...houses(t, c)]]))
  return {
    bav, sav, prastara, trikona, ekadhipatya, pinda, invariantsOk: true,
    expectedTotals: { bav: { Su: 48, Mo: 49, Ma: 39, Me: 54, Ju: 56, Ve: 52, Sa: 39 }, sav: 337 },
    bavOffsets: { variant: s.strength.ashtakavarga.bavVariant, table },
    bavOffsetsHold: mockBavOffsetsHold(prastara, table, signs),
    kakshyaSource: 'Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31',
    ...(trace ? { shodhanaTrace: sh.trace } : {}),
  }
}

// ---------------------------------------------------------------------------------------------------
// Chart builder
// ---------------------------------------------------------------------------------------------------

// ---------------------------------------------------------------------------------------------------
// Unknown birth time (mock of unknown-time UT-3..UT-9)
// ---------------------------------------------------------------------------------------------------

/** The [start, end) runs of `valueAt` over [U0, U1): sampled every `STEP` days (15 minutes), each change refined to a second. */
function runsOver<T>(U0: number, U1: number, valueAt: (jd: number) => T, STEP = 1 / 96): UnknownTimeAlternative<T>[] {
  const at = (jd: number): T => valueAt(Math.min(jd, U1 - 1e-7))
  const out: UnknownTimeAlternative<T>[] = []
  let start = U0
  let v = at(U0)
  for (let t = U0; t < U1; t += STEP) {
    const next = Math.min(U1, t + STEP)
    if (at(next) === v) continue
    let lo = t
    let hi = next
    while (hi - lo > 1 / 86400) {
      const m = (lo + hi) / 2
      if (at(m) === v) lo = m
      else hi = m
    }
    out.push({ value: v, start, end: hi })
    start = hi
    v = at(hi)
  }
  out.push({ value: v, start, end: U1 })
  return out
}

/** The seed lord and its full years of a nakṣatra in the mock's tables (buildTree's first period). */
function seedOf(system: 'vimshottari' | 'yogini' | 'ashtottari', n: number): { lord: PlanetId | YoginiName; years: number; group: number } {
  if (system === 'vimshottari') return { lord: nakshatraLord(n), years: VIMSHOTTARI_YEARS[nakshatraLord(n)], group: n }
  if (system === 'yogini') {
    const r = (n + 1 + 3) % 8
    const y = YOGINIS[(r === 0 ? 8 : r) - 1]!
    return { lord: y.name, years: y.years, group: n }
  }
  const g = Math.max(0, ASHT_GROUPS.findIndex((grp) => grp.includes(n)))
  return { lord: ASHT[g]!.lord, years: ASHT[g]!.years, group: g }
}

/** The end of the first mahādaśā for a birth at `t` (buildTree's arithmetic: the unelapsed share of the seed's years). */
function md1EndAt(system: 'vimshottari' | 'yogini' | 'ashtottari', t: number, yd: number): number {
  const n = nak(siderealLon('Mo', t))
  const { years } = seedOf(system, n.index)
  if (system !== 'ashtottari') return t + (1 - n.fraction) * years * yd
  const grp = ASHT_GROUPS.find((x) => x.includes(n.index)) ?? [n.index]
  return t + (1 - (grp.indexOf(n.index) + n.fraction) / grp.length) * years * yd
}

/**
 * The unknown-time part of a mock chart (unknown-time UT-3..UT-9; INT-R w2a item 12): computed for the working moment
 * `workingJdUt` (local noon, or sunrise under `core.time.unknownAnchor: 'sunrise'` when the day has one) of the civil
 * date of `input`, whose window is that day at the chart's one offset (the engine reads the clock's real day, which a
 * DST change makes 23 or 25 hours). The Moon's signs and nakṣatras over the window, one daśā candidate per Moon
 * nakṣatra (Aṣṭottarī merging a lord's consecutive nakṣatras), each graha's arc, the `indeterminate` keys of the facts
 * that change over the day, and the TIME_UNKNOWN warning. The browser preview's stand-in, so the unknown-time surfaces
 * (the time bar's sentence, the Daśā candidates) can be seen under `npm run dev:mock`.
 */
export function mockUnknownTime(
  input: ChartInput,
  s: CalcSettings,
  chart: Pick<ChartResult, 'dashas' | 'vargas'>,
  day: { workingJdUt: number; midnightJdUt: number; anchorUsed: UnknownTimeResult['anchorUsed']; fallback: UnknownTimeResult['fallback']; offsetMinutes: number },
): { indeterminate: string[]; unknownTime: UnknownTimeResult; warning: ChartWarning } {
  const U0 = day.midnightJdUt
  const U1 = U0 + 1
  const yd = yearDays(s)
  const moonSigns = runsOver(U0, U1, (jd) => signOf(siderealLon('Mo', jd)))
  const moonNakshatras = runsOver(U0, U1, (jd) => nak(siderealLon('Mo', jd)).index)
  const moonPadas = runsOver(U0, U1, (jd) => nak(siderealLon('Mo', jd)).padaIndex)
  const systems: ('vimshottari' | 'yogini' | 'ashtottari')[] = []
  const unavailable: DashaUnavailable[] = []
  if (s.dasha.vimshottari.seed === 'lagna') unavailable.push({ system: 'vimshottari', reason: 'lagnaSeed' })
  else systems.push('vimshottari')
  if (chart.dashas.yogini) systems.push('yogini')
  if (chart.dashas.ashtottari) systems.push('ashtottari')
  if (chart.dashas.chara) unavailable.push({ system: 'chara', reason: 'lagnaSeed' })
  const dashaCandidates: DashaSeedCandidate[] = []
  for (const system of systems) {
    const groups: { seed: ReturnType<typeof seedOf>; naks: number[]; start: number; end: number }[] = []
    for (const seg of moonNakshatras) {
      const seed = seedOf(system, seg.value)
      const last = groups[groups.length - 1]
      if (system === 'ashtottari' && last && last.seed.group === seed.group) {
        last.naks.push(seg.value)
        last.end = seg.end
      } else groups.push({ seed, naks: [seg.value], start: seg.start, end: seg.end })
    }
    for (const g of groups) {
      const a = md1EndAt(system, g.start, yd)
      const b = md1EndAt(system, g.end - 1e-7, yd)
      dashaCandidates.push({
        system,
        seedLord: g.seed.lord,
        years: g.seed.years,
        nakshatras: g.naks,
        utWindow: { start: g.start, end: g.end },
        md1EndEarliest: Math.min(a, b),
        md1EndLatest: Math.max(a, b),
        // UT-6.5: the mock's trees carry no seed sensitivity, so no range of it
        sensitivityRange: null,
      })
    }
  }
  const arcs = {} as Record<PlanetId, GrahaArc>
  for (const p of PLANET_IDS) {
    const startLon = siderealLon(p, U0)
    const endLon = siderealLon(p, U1 - 1e-7)
    const d = norm(endLon - startLon + 180) - 180
    const lo = d >= 0 ? startLon : endLon
    // UT-8's latitude range over [U0, U1]: the least and greatest of the mock's latitude at runsOver's 15-minute samples
    // and the window's end (the nodes lie on the ecliptic: 0)
    let latLo = 0
    let latHi = 0
    if (p !== 'Ra' && p !== 'Ke') {
      latLo = Infinity
      latHi = -Infinity
      for (let t = U0; ; t = Math.min(U1 - 1e-7, t + 1 / 96)) {
        const b = mockLat(p, t)
        latLo = Math.min(latLo, b)
        latHi = Math.max(latHi, b)
        if (t >= U1 - 1e-7) break
      }
    }
    arcs[p] = { startLon, endLon, lo, hi: lo + Math.abs(d), stations: [], latLo, latHi }
  }
  const keys = new Set<string>(['lagna', 'houses', 'arudhas', 'specialLagnas', 'strength', 'ashtakavarga'])
  for (const sys of ['vimshottari', 'yogini', 'ashtottari', 'chara'] as const) if (chart.dashas[sys]) keys.add(`dashas.${sys}`)
  for (const [K, c] of Object.entries(chart.vargas.charts)) if (c && 'As' in c.positions) keys.add(`vargas.${K}.As`)
  const changes = (f: (jd: number) => number): boolean => runsOver(U0, U1, f).length > 1
  for (const p of PLANET_IDS) {
    if (changes((jd) => signOf(siderealLon(p, jd)))) keys.add(`bodies.${p}.sign`)
    if (changes((jd) => nak(siderealLon(p, jd)).index)) keys.add(`bodies.${p}.nakshatra`)
    if (changes((jd) => nak(siderealLon(p, jd)).padaIndex)) keys.add(`bodies.${p}.pada`)
  }
  const elong = (jd: number): number => {
    const x = sunMoon(jd)
    return norm(x.mo - x.su)
  }
  if (changes((jd) => Math.floor(elong(jd) / 12))) keys.add('panchanga.tithi')
  if (changes((jd) => Math.floor(elong(jd) / 6))) keys.add('panchanga.karana')
  if (changes((jd) => Math.floor(norm(sunMoon(jd).mo + sunMoon(jd).su) / (360 / 27)))) keys.add('panchanga.yoga')
  if (changes((jd) => nak(siderealLon('Mo', jd)).padaIndex)) keys.add('panchanga.nakshatra')
  if (moonSigns.length > 1) keys.add('panchanga.moonSign')
  if (changes((jd) => signOf(siderealLon('Su', jd)))) keys.add('panchanga.sunSign')
  // the vāra changes at a sunrise inside the day (the engine's day walk, UT-7.1(c)); a polar day without one keeps it
  // (INT-R coh f1: the chart header leaves out a vāra the birth time decides)
  const rise = mockSunTimes(U0, input.place.lat, input.place.lon).rise
  if (rise !== null && rise > U0 && rise < U1) keys.add('panchanga.vara')
  // UT-5.1 the vāra's day ranges, as the mock's birthPanchanga reads the vāra: the previous day's sunrise's until the
  // day's sunrise, that sunrise's after it; none on a day without a sunrise
  const varaOf = (sr: number | null): WeekdayIndex | null => (sr === null ? null : Math.floor(sr + day.offsetMinutes / 1440 + 1.5) % 7)
  const before = mockSunTimes(U0 - 1, input.place.lat, input.place.lon).rise
  const varas: UnknownTimeAlternative<WeekdayIndex | null>[] =
    rise !== null && rise > U0 && rise < U1
      ? [
          { value: varaOf(before), start: U0, end: rise },
          { value: varaOf(rise), start: rise, end: U1 },
        ]
      : [{ value: rise === null ? null : varaOf(rise <= U0 ? rise : before), start: U0, end: U1 }]
  const { year, month, day: dd } = input.dateTime
  const D = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(dd).padStart(2, '0')}`
  const wall = new Date(Math.round((day.workingJdUt - 2440587.5) * 86_400_000) + day.offsetMinutes * 60_000).toISOString().slice(11, 19)
  const off = `UTC${day.offsetMinutes < 0 ? '−' : '+'}${String(Math.floor(Math.abs(day.offsetMinutes) / 60)).padStart(2, '0')}:${String(Math.abs(day.offsetMinutes) % 60).padStart(2, '0')}`
  const message =
    day.anchorUsed === 'sunrise'
      ? `Birth time unknown: the chart is computed for sunrise, ${wall} (${off}) on ${D}, as a working assumption.`
      : day.fallback === 'noSunrise'
        ? `Birth time unknown: there is no sunrise at this place on ${D}, so the chart is computed for local noon, ${wall} (${off}), as a working assumption.`
        : `Birth time unknown: the chart is computed for local noon, ${wall} (${off}) on ${D}, as a working assumption.`
  const unknownTime: UnknownTimeResult = {
    anchor: s.core.time.unknownAnchor,
    anchorUsed: day.anchorUsed,
    fallback: day.fallback,
    noonResolution: day.anchorUsed === 'localNoon' ? 'single' : null,
    civilDate: { year, month, day: dd },
    workingJdUt: day.workingJdUt,
    window: { start: U0, end: U1 },
    moonSigns,
    moonNakshatras,
    moonPadas,
    varas,
    dashaCandidates,
    unavailable,
    arcs,
    // UT-8.1: the mock's ayanāṃśa is linear in time, so its least and greatest over the window are at the window's ends
    ayanamsaRange: { lo: mockAyanamsa(U0), hi: mockAyanamsa(U1) },
  }
  const warning: ChartWarning = {
    code: 'TIME_UNKNOWN',
    severity: 'warning',
    message,
    source: 'unknown-time §9',
    data: { anchor: unknownTime.anchor, anchorUsed: day.anchorUsed, fallback: day.fallback, civilDate: D, workingJdUt: day.workingJdUt, windowStartJdUt: U0, windowEndJdUt: U1, moonSignCount: moonSigns.length, moonNakshatraCount: moonNakshatras.length },
  }
  return { indeterminate: [...keys].sort(), unknownTime, warning }
}

// ---------------------------------------------------------------------------------------------------
// Transit ledger (mock of transits §3, §4)
// ---------------------------------------------------------------------------------------------------

/** The mock's sidereal speed of `p` in degrees a day (a central difference). */
function speedOf(p: PlanetId, jd: number): number {
  return norm(siderealLon(p, jd + 0.05) - siderealLon(p, jd - 0.05) + 180) - 180
}

/** Saturn's zones (transits §4.1), each as the houses from its reference sign that belong to it. */
const SATURN_ZONES = { sadeSati: [12, 1, 2], ashtama: [8], kantaka: [4, 7, 10], dhaiya: [4, 8] } as const

/** One Saturn zone over [lo, hi) from Saturn's sign runs (sign basis): its raw spans and their merged runs. */
function saturnZone(runs: UnknownTimeAlternative<number>[], lo: number, hi: number, reference: 'moon' | 'lagna', ref: number, houses: readonly number[], phased: boolean): SaturnZone {
  const raw: SaturnRaw[] = []
  for (const r of runs) {
    const house = mod12(r.value - ref) + 1
    if (!houses.includes(house)) continue
    raw.push({ start: r.start, end: r.end, openStart: r.start <= lo, openEnd: r.end >= hi, sign: r.value, house, phase: phased ? ((houses.indexOf(house) + 1) as 1 | 2 | 3) : null })
  }
  const merged: SaturnMerged[] = []
  for (const r of raw) {
    const last = merged[merged.length - 1]
    if (last && last.end === r.start) {
      last.end = r.end
      last.openEnd = r.openEnd
    } else merged.push({ start: r.start, end: r.end, openStart: r.openStart, openEnd: r.openEnd, phases: [] })
    if (r.phase !== null) {
      const m = merged[merged.length - 1]!
      const prev = m.phases[m.phases.length - 1]
      if (!prev || prev.phase < r.phase) m.phases.push({ phase: r.phase, start: r.start, end: r.end })
      else prev.end = r.end
    }
  }
  for (const m of merged) m.phases.forEach((ph, i) => (ph.end = m.phases[i + 1]?.start ?? m.end))
  return { reference, referenceSign: ref, raw, merged }
}

/**
 * The transit ledger of `natal` over [start, end) (mock of transits §3, §4; INT-R w2a item 12): each followed body's
 * state at `start`, its sign and nakṣatra crossings and its stations, and Saturn's zones on the sign basis over the
 * window itself (the engine searches past it for whole spans, `clippedLo` / `clippedHi`). The browser preview's
 * stand-in, so the Transit view's Saturn panel can be seen under `npm run dev:mock`.
 */
export function mockTransitLedger(natal: ChartResult, s: CalcSettings, start: number, end: number, bodies: readonly PlanetId[] = PLANET_IDS): TransitLedger {
  const follow = PLANET_IDS.filter((p) => bodies.includes(p))
  const initial: TransitBodyState[] = follow.map((p) => {
    const lon = siderealLon(p, start)
    return { body: p, sign: signOf(lon), nakshatra: nak(lon).index, lon, retrograde: p === 'Ra' || p === 'Ke' ? true : speedOf(p, start) < 0 }
  })
  const events: TransitEvent[] = []
  const order = (p: PlanetId): number => PLANET_IDS.indexOf(p)
  for (const p of follow) {
    const node = p === 'Ra' || p === 'Ke'
    const step = p === 'Mo' ? 1 / 48 : p === 'Su' || p === 'Me' || p === 'Ve' ? 1 / 4 : 1
    const motion = (jd: number): 'direct' | 'retrograde' => (node || speedOf(p, jd) < 0 ? 'retrograde' : 'direct')
    for (const kind of ['sign', 'nakshatra'] as const) {
      const runs = runsOver(start, end, (jd) => (kind === 'sign' ? signOf(siderealLon(p, jd)) : nak(siderealLon(p, jd)).index), step)
      for (let i = 1; i < runs.length; i++) {
        const m = motion(runs[i]!.start)
        events.push({ kind, body: p, jdUt: runs[i]!.start, from: runs[i - 1]!.value, to: runs[i]!.value, motion: m, contrary: node ? m === 'direct' : m === 'retrograde' })
      }
    }
    if (p === 'Su' || p === 'Mo' || node) continue
    for (const r of runsOver(start, end, (jd) => speedOf(p, jd) < 0, 1).slice(1)) {
      events.push({ kind: 'station', body: p, jdUt: r.start, station: r.value ? 'retrograde' : 'direct', lon: siderealLon(p, r.start) })
    }
  }
  const KIND = { station: 0, sign: 1, nakshatra: 2 } as const
  events.sort((a, b) => a.jdUt - b.jdUt || order(a.body) - order(b.body) || KIND[a.kind] - KIND[b.kind])
  const moonSign = natal.bodies.Mo.sign
  const sa = runsOver(start, end, (jd) => signOf(siderealLon('Sa', jd)), 1)
  const kantakaRef = s.transits.kantaka.reference === 'lagna' ? natal.lagna.sign : moonSign
  // transits §4.6: under an unknown birth time whose date holds two or more Moon signs, the Moon-counted zones per sign
  const moonSigns = natal.unknownTime?.moonSigns.map((a) => a.value) ?? []
  const byMoonSign: SaturnMoonSignZones[] =
    moonSigns.length < 2
      ? []
      : moonSigns.map((m) => ({
          moonSign: m,
          sadeSati: s.transits.sadeSati.basis === 'sign' ? saturnZone(sa, start, end, 'moon', m, SATURN_ZONES.sadeSati, true) : null,
          ashtama: saturnZone(sa, start, end, 'moon', m, SATURN_ZONES.ashtama, false),
          kantaka: s.transits.kantaka.reference === 'moon' ? saturnZone(sa, start, end, 'moon', m, SATURN_ZONES.kantaka, false) : null,
          dhaiya: saturnZone(sa, start, end, 'moon', m, SATURN_ZONES.dhaiya, false),
        }))
  return {
    start,
    end,
    bodies: follow,
    basis: { ayanamsa: s.core.ayanamsa.mode, nodes: s.core.nodes.type, nodesAlwaysRetrograde: s.core.nodes.alwaysRetrograde, topocentric: s.core.positions.topocentric },
    natal: { moonSign, moonLon: natal.bodies.Mo.lon, lagnaSign: natal.lagna.sign },
    initial,
    events,
    saturn: {
      search: { lo: start, hi: end, clippedLo: false, clippedHi: false },
      sadeSati: { ...saturnZone(sa, start, end, 'moon', moonSign, SATURN_ZONES.sadeSati, true), basis: 'sign' },
      ashtama: saturnZone(sa, start, end, 'moon', moonSign, SATURN_ZONES.ashtama, false),
      kantaka: saturnZone(sa, start, end, s.transits.kantaka.reference, kantakaRef, SATURN_ZONES.kantaka, false),
      dhaiya: saturnZone(sa, start, end, 'moon', moonSign, SATURN_ZONES.dhaiya, false),
    },
    saturnByMoonSign: byMoonSign,
    warnings: [],
  }
}

export interface MockTimeInfo {
  jdUt: number
  offsetMinutes: number
  resolution: TimeResolution & { status: 'ok'; jdUt: number; jdTt: number }
}

const TARA: TaraName[] = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyari', 'Sadhana', 'Naidhana', 'Mitra', 'ParamaMitra']
const REQUIRED: Record<SevenPlanetId, number> = { Su: 390, Mo: 360, Ma: 300, Me: 420, Ju: 390, Ve: 330, Sa: 300 }
const NAISARGIKA: Record<SevenPlanetId, number> = { Su: 60, Mo: 51.43, Ve: 42.86, Ju: 34.29, Me: 25.71, Ma: 17.14, Sa: 8.57 }
const DIG_POINT: Record<SevenPlanetId, number> = { Su: 10, Ma: 10, Ju: 1, Me: 1, Mo: 4, Ve: 4, Sa: 7 }

// ---------------------------------------------------------------------------------------------------
// Bhāveśa (mock of IR-OV §2–§5, the engine's `bhaveshaFrom` in src/engine/bhavesha.ts)
// ---------------------------------------------------------------------------------------------------
// The engine's rule over the mock's own signs, so the browser preview's Bhāveśa card draws its table:
// test/integration/instrument-contracts.test.ts checks it against `bhaveshaFrom` on the same signs. The mock chart has
// no `yogas`, so an exchange's `yogaKey` is null, as the engine's is for a chart without them.

const BHAVESHA_SOURCE: Readonly<Record<BhaveshaResult['reference'], string>> = {
  lagna: 'BPHS 24; lords BPHS 4.6–4.24; count from the bhāva PD 15.4, 15.20; 6/8/12 PD 15.5; exchange PD 6.32',
  moon: 'BPHS 74.5–9 (from the Candra lagna); BPHS 24; lords BPHS 4.6–4.24; count from the bhāva PD 15.4, 15.20; 6/8/12 PD 15.5; exchange PD 6.32',
}

/**
 * IR-OV §2–§5: the twelve bhāvas counted from `refSign` with their lords, and where each chain of lords ends. A
 * house's occupants by ascending longitude, ties in CANON order (§2.4).
 */
export function mockBhavesha(reference: BhaveshaResult['reference'], refSign: number, bodies: Readonly<Record<PlanetId, { sign: number; lon: number }>>): BhaveshaResult {
  const canon = (p: PlanetId): number => PLANET_IDS.indexOf(p)
  const byLon = [...PLANET_IDS].sort((a, b) => bodies[a].lon - bodies[b].lon || canon(a) - canon(b))
  const houses: BhaveshaHouse[] = []
  for (let h = 1; h <= 12; h++) {
    const sign = mod12(refSign + h - 1)
    const lord = SIGN_LORD[sign] as SevenPlanetId
    const lordHouse = houseFrom(bodies[lord].sign, refSign)
    const countFromHouse = houseFrom(bodies[lord].sign, sign)
    const dusthanaFrom = countFromHouse === 6 || countFromHouse === 8 || countFromHouse === 12 ? countFromHouse : null
    houses.push({ h, sign, lord, lordHouse, countFromHouse, ownHouse: lordHouse === h, dusthanaFrom, occupants: byLon.filter((p) => bodies[p].sign === sign) })
  }
  const f = (h: number): number => houses[h - 1]!.lordHouse
  // §3.2: each house's walk up to and including its first repeated house; its cycle is named by the cycle's least house
  const paths: number[][] = []
  const cycleMin: number[] = []
  for (let h = 1; h <= 12; h++) {
    const path = [h]
    let x = f(h)
    while (!path.includes(x)) {
      path.push(x)
      x = f(x)
    }
    path.push(x)
    paths.push(path)
    let m = x
    for (let y = f(x); y !== x; y = f(y)) m = Math.min(m, y)
    cycleMin.push(m)
  }
  // §3.3, §3.4: terminals by least member, members in the map's direction; one exchange per two-member terminal
  const firsts = [...new Set(cycleMin)].sort((a, b) => a - b)
  const terminals: BhaveshaResult['cycles']['terminals'] = firsts.map((m0) => {
    const members = [m0]
    for (let y = f(m0); y !== m0; y = f(y)) members.push(y)
    const basin = cycleMin.flatMap((m, i) => (m === m0 ? [i + 1] : []))
    return { members, kind: members.length === 1 ? 'own' : members.length === 2 ? 'exchange' : 'cycle', basin }
  })
  const exchanges = terminals.filter((t) => t.kind === 'exchange').map((t) => ({ a: t.members[0]!, b: t.members[1]!, yogaKey: null }))
  return { reference, houses, cycles: { terminals, terminalOf: cycleMin.map((m) => firsts.indexOf(m)), paths }, exchanges, source: BHAVESHA_SOURCE[reference] }
}

/**
 * IR-OV §4.1 under an unknown birth time: counted from the Candra lagna when no graha's sign is among the day's
 * varying keys, and no record otherwise.
 */
export function mockUnknownBhavesha(chart: Pick<ChartResult, 'bodies'>, indeterminate: readonly string[]): BhaveshaResult | null {
  return PLANET_IDS.some((p) => indeterminate.includes(`bodies.${p}.sign`)) ? null : mockBhavesha('moon', chart.bodies.Mo.sign, chart.bodies)
}

export function buildMockChart(input: ChartInput, settings: CalcSettings, time: MockTimeInfo): ChartResult {
  const jd = time.jdUt
  const { lat, lon } = input.place
  const exact = isChartA(jd, lat, lon)
  const ayan = exact ? CHART_A.ayan : mockAyanamsa(jd)
  const lonOf = (p: PlanetId): number => (exact ? CHART_A.bodies[p] : siderealLon(p, jd))
  const asc = tropicalAsc(jd, lat, lon)
  const ascSid = exact ? CHART_A.asc : norm(asc.asc - ayan)
  const lagnaSign = signOf(ascSid)

  const bodies = {} as Record<PlanetId, BodyPosition>
  for (const p of PLANET_IDS) {
    const l = lonOf(p)
    const speed = p === 'Ra' || p === 'Ke' ? -0.0529538 : norm(siderealLon(p, jd + 0.5) - siderealLon(p, jd - 0.5) + 180) - 180
    const retro = p === 'Ra' || p === 'Ke' ? settings.core.nodes.alwaysRetrograde || speed < 0 : speed < 0
    bodies[p] = {
      id: p, lon: l, sign: signOf(l), degInSign: l - 30 * signOf(l), nakshatra: nak(l), lat: mockLat(p, jd), distanceAu: 1, speedLon: speed, speedLat: 0,
      retrograde: exact ? p === 'Sa' || p === 'Ra' || p === 'Ke' : retro,
      stationary: false, declination: 0, rightAscension: norm(l + ayan), tropicalLon: norm(l + ayan),
    }
  }
  const lagna = {
    id: 'As' as const, lon: ascSid, sign: lagnaSign, degInSign: ascSid - 30 * lagnaSign, nakshatra: nak(ascSid), mc: norm(asc.mc - ayan), armc: asc.armc,
  }

  // Houses
  const houseOf = {} as Record<PointId, number>
  houseOf.As = 1
  for (const p of PLANET_IDS) houseOf[p] = mod12(bodies[p].sign - lagnaSign) + 1
  const madhyas = Array.from({ length: 12 }, (_, i) => norm(ascSid + 30 * i))
  const sandhis = madhyas.map((m) => norm(m - 15))

  // Dignity and relationships
  const dignity = {} as Record<PlanetId, DignityKey>
  const temporal = {} as ChartResult['dignity']['relationships']['temporal']
  const naturalRel = {} as ChartResult['dignity']['relationships']['natural']
  const compound = {} as ChartResult['dignity']['relationships']['compound']
  for (const p of SEVEN_PLANET_IDS) {
    naturalRel[p] = {}
    temporal[p] = {}
    compound[p] = {}
    for (const q of SEVEN_PLANET_IDS) {
      if (p === q) continue
      const n = natural(p, q)
      const h = mod12(bodies[q].sign - bodies[p].sign) + 1
      const t = [2, 3, 4, 10, 11, 12].includes(h) ? 'friend' : 'enemy'
      naturalRel[p][q] = n
      temporal[p][q] = t
      const score = (n === 'friend' ? 1 : n === 'enemy' ? -1 : 0) + (t === 'friend' ? 1 : -1)
      compound[p][q] = (['greatEnemy', 'enemy', 'neutral', 'friend', 'greatFriend'] as CompoundRelation[])[score + 2] ?? 'neutral'
    }
  }
  for (const p of PLANET_IDS) {
    if (p === 'Ra' || p === 'Ke') {
      dignity[p] = 'none'
      continue
    }
    const b = bodies[p]
    const ex = EXALTATION[p]
    const mt = MOOLATRIKONA[p]
    if (b.sign === ex.sign) dignity[p] = 'exalted'
    else if (b.sign === ex.debilSign) dignity[p] = 'debilitated'
    else if (b.sign === mt.sign && b.degInSign >= mt.from && b.degInSign < mt.to) dignity[p] = 'moolatrikona'
    else if (OWN_SIGNS[p].includes(b.sign)) dignity[p] = 'own'
    else {
      const lord = SIGN_LORD[b.sign] as SevenPlanetId
      dignity[p] = compound[p][lord] ?? 'neutral'
    }
  }
  const grahaAspects: GrahaAspect[] = []
  for (const p of PLANET_IDS) {
    for (let h = 2; h <= 12; h++) {
      let grade: GrahaAspect['grade'] | null = null
      const isNode = p === 'Ra' || p === 'Ke'
      if (h === 7) grade = isNode && settings.jaimini.drishti.nodes === 'none' ? null : 1
      else if (isNode) grade = settings.jaimini.drishti.nodes === 'jupiterLike' && (h === 5 || h === 9) ? 1 : null
      else if ((p === 'Ma' && (h === 4 || h === 8)) || (p === 'Ju' && (h === 5 || h === 9)) || (p === 'Sa' && (h === 3 || h === 10))) grade = 1
      else if (h === 4 || h === 8) grade = 0.75
      else if (h === 5 || h === 9) grade = 0.5
      else if (h === 3 || h === 10) grade = 0.25
      if (grade !== null) grahaAspects.push({ from: p, toSign: mod12(bodies[p].sign + h - 1), houseFromPlanet: h, grade })
    }
  }
  const rasiAspects = Array.from({ length: 12 }, (_, s) => {
    const q = s % 3
    if (q === 0) return [1, 4, 7, 10].filter((t) => t !== mod12(s + 1))
    if (q === 1) return [0, 3, 6, 9].filter((t) => t !== mod12(s - 1))
    return [2, 5, 8, 11].filter((t) => t !== s)
  })
  const combustion = {} as Record<PlanetId, CombustionInfo>
  const cs = settings.core.combustion
  for (const p of PLANET_IDS) {
    const dist = Math.abs(norm(bodies[p].lon - bodies.Su.lon + 180) - 180)
    const table = cs.orbs as Record<string, { direct: number; retrograde: number }>
    const own = table[p]
    // SU3 (IR-SU §3): Saturn's one orb; the Moon's direct orb both ways; Ma–Ve's retrograde column under
    // useRetrogradeOrbs; none for the Sun and the nodes. The orb applied is the one of the graha's motion.
    const orbs = p === 'Sa' ? { direct: cs.saturnOrb, retrograde: cs.saturnOrb } : own ? { direct: own.direct, retrograde: p !== 'Mo' && cs.useRetrogradeOrbs ? own.retrograde : own.direct } : null
    const o = orbs === null ? null : bodies[p].retrograde ? orbs.retrograde : orbs.direct
    combustion[p] = { combust: o !== null && dist < o, distanceDeg: dist, orbDeg: o, measure: 'longitude', fellBackToLongitude: false, orbs }
  }

  // Vargas
  const points: { id: VargaPointId; lon: number }[] = [
    { id: 'As', lon: ascSid },
    ...PLANET_IDS.map((p) => ({ id: p, lon: bodies[p].lon })),
  ]
  const sunrise = birthPanchanga(jd, lat, lon, time.offsetMinutes)
  const sr = sunrise.sun.sunrise
  const elapsedMin = sr === null ? null : (jd - sr) * 1440
  const sunLon = bodies.Su.lon
  const hora = elapsedMin === null ? null : norm(sunLon + (elapsedMin / 60) * 30)
  const ghati = elapsedMin === null ? null : norm(sunLon + (elapsedMin / 24) * 30)
  const bhava = elapsedMin === null ? null : norm(sunLon + (elapsedMin / 120) * 30)
  const dhuma = norm(sunLon + 133 + 1 / 3)
  const vyatipata = norm(360 - dhuma)
  const parivesha = norm(vyatipata + 180)
  const indrachapa = norm(360 - parivesha)
  const upaketu = norm(indrachapa + 16 + 2 / 3)
  const gulikaLon = norm(ascSid + 97.3)
  const mandiLon = norm(ascSid + 104.9)
  const specials: { id: VargaPointId; lon: number | null }[] = [
    { id: 'HL', lon: hora }, { id: 'GL', lon: ghati }, { id: 'BL', lon: bhava }, { id: 'Md', lon: mandiLon }, { id: 'Gk', lon: gulikaLon },
    { id: 'Dh', lon: dhuma }, { id: 'Vy', lon: vyatipata }, { id: 'Pv', lon: parivesha }, { id: 'IC', lon: indrachapa }, { id: 'UK', lon: upaketu },
  ]
  for (const sp of specials) if (sp.lon !== null) points.push({ id: sp.id, lon: sp.lon })
  const charts: Partial<Record<VargaKey, VargaChart>> = {}
  for (const v of ALL_VARGAS) {
    if (v === 'D150' && !settings.vargas.experimental) continue
    const positions: Partial<Record<VargaPointId, VargaPosition>> = {}
    for (const pt of points) positions[pt.id] = vargaPos(v, pt.lon)
    charts[v] = { key: v, method: positions.As?.method ?? 'parashara', experimental: v === 'D150', unverified: SECONDARY_SOURCE_VARGA_KEYS.includes(v), positions, lagnaSign: positions.As?.sign ?? 0 }
  }
  const vargottamaD9: Partial<Record<PointId, boolean>> = {}
  for (const p of ['As', ...PLANET_IDS] as PointId[]) {
    const d1 = p === 'As' ? lagnaSign : bodies[p].sign
    vargottamaD9[p] = charts.D9?.positions[p]?.sign === d1
  }
  const SCHEMES: Record<VimshopakaScheme, Partial<Record<VargaKey, number>>> = {
    shadvarga: { D1: 6, D2: 2, D3: 4, D9: 5, D12: 2, D30: 1 },
    saptavarga: { D1: 5, D2: 2, D3: 3, D7: 2.5, D9: 4.5, D12: 2, D30: 1 },
    dasavarga: { D1: 3, D2: 1.5, D3: 1.5, D7: 1.5, D9: 1.5, D10: 1.5, D12: 1.5, D16: 1.5, D30: 1.5, D60: 5 },
    shodasavarga: { D1: 3.5, D2: 1, D3: 1, D4: 0.5, D7: 0.5, D9: 3, D10: 0.5, D12: 0.5, D16: 2, D20: 0.5, D24: 0.5, D27: 0.5, D30: 1, D40: 0.5, D45: 0.5, D60: 4 },
  }
  const vimshopaka = {} as ChartResult['vargas']['vimshopaka']
  const amsaGroups = {} as ChartResult['vargas']['amsaGroups']
  const AMSA_NAMES: (string | null)[] = [null, null, 'Pārijāta', 'Uttama', 'Gopura', 'Siṃhāsana', 'Pārāvata', 'Devaloka', 'Brahmaloka', 'Airāvata', 'Śrīdhāma']
  for (const [scheme, weights] of Object.entries(SCHEMES) as [VimshopakaScheme, Partial<Record<VargaKey, number>>][]) {
    vimshopaka[scheme] = {}
    amsaGroups[scheme] = {}
    for (const p of SEVEN_PLANET_IDS) {
      const contributions = (Object.entries(weights) as [VargaKey, number][]).map(([v, w]) => {
        const sign = charts[v]?.positions[p]?.sign ?? 0
        const lord = SIGN_LORD[sign] as SevenPlanetId
        const rel = lord === p ? 'own' : compound[p][lord] ?? 'neutral'
        const vishwa = { own: 20, greatFriend: 18, friend: 15, neutral: 10, enemy: 7, greatEnemy: 5 }[rel]
        return { varga: v, weight: w, sign, signLord: lord as PlanetId, vishwa, points: (w * vishwa) / 20 }
      })
      const score = contributions.reduce((a, c) => a + c.points, 0)
      const grade = score < 5 ? 'Not capable' : score < 10 ? 'Some good effects' : score <= 15 ? 'Mediocre' : 'Wholly favourable'
      vimshopaka[scheme][p] = { score, grade, contributions }
      const good = contributions.filter((c) => c.vishwa === 20).map((c) => c.varga)
      amsaGroups[scheme][p] = { goodCount: good.length, name: AMSA_NAMES[good.length] ?? null, goodVargas: good }
    }
  }
  const shashtiamsa = {} as ChartResult['vargas']['shashtiamsa']
  for (const p of ['As', ...PLANET_IDS] as PointId[]) {
    const l = p === 'As' ? ascSid : bodies[p].lon
    const part = Math.floor(((l % 30) * 60) / 30)
    shashtiamsa[p] = { number: part + 1, name: `Ṣaṣṭyaṃśa ${part + 1}`, nature: part % 3 === 0 ? 'malefic' : 'benefic' }
  }

  // Karakas
  const adv = (p: PlanetId): number => (p === 'Ra' ? 30 - bodies.Ra.degInSign : bodies[p].degInSign)
  const candidates: PlanetId[] = ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', ...(settings.jaimini.karaka.scheme === 'eight' ? (['Ra'] as PlanetId[]) : [])]
  const sorted = [...candidates].sort((a, b) => adv(b) - adv(a))
  const codes: KarakaCode[] =
    settings.jaimini.karaka.scheme === 'eight'
      ? ['AK', 'AmK', 'BK', 'MK', 'PiK', 'PK', 'GK', 'DK']
      : settings.jaimini.karaka.scheme === 'sevenNoPitri'
        ? ['AK', 'AmK', 'BK', 'MK', 'PK', 'GK', 'DK']
        : ['AK', 'AmK', 'BK', 'MK/PK', 'PiK', 'GK', 'DK']
  const assignments: KarakaAssignment[] = codes.map((k, i) => {
    const p = sorted[i] ?? null
    return { karaka: k, planet: p, advancement: p ? adv(p) : null }
  })
  const byPlanet: Partial<Record<PlanetId, KarakaCode>> = {}
  for (const a of assignments) if (a.planet) byPlanet[a.planet] = a.karaka

  // Arudhas
  const padas = Array.from({ length: 12 }, (_, i) => {
    const hs = mod12(lagnaSign + i)
    const lord = SIGN_LORD[hs] as PlanetId
    const ls = bodies[lord].sign
    const n = mod12(ls - hs)
    let pada = mod12(ls + n)
    let exceptionApplied = false
    if (settings.jaimini.arudha.exceptions === 'bphs' && (pada === hs || pada === mod12(hs + 6))) {
      pada = mod12(pada + 9)
      exceptionApplied = true
    }
    return { house: i + 1, sign: pada, lordUsed: lord, exceptionApplied }
  })

  const moonNak = bodies.Mo.nakshatra.index
  const tara = {} as Record<PlanetId, { count: number; tara: number; name: TaraName }>
  for (const p of PLANET_IDS) {
    const count = ((bodies[p].nakshatra.index - moonNak + 27) % 27) + 1
    const t = ((count - 1) % 9) + 1
    tara[p] = { count, tara: t, name: TARA[t - 1] as TaraName }
  }
  const baladi = {} as ChartResult['avasthas']['baladi']
  const jagradadi = {} as ChartResult['avasthas']['jagradadi']
  const BAL = ['BALA', 'KUMARA', 'YUVA', 'VRIDDHA', 'MRITA'] as const
  for (const p of PLANET_IDS) {
    const b = bodies[p]
    const i = Math.min(4, Math.floor(b.degInSign / 6))
    baladi[p] = BAL[b.sign % 2 === 0 ? i : 4 - i] ?? 'BALA'
    const dg = dignity[p]
    jagradadi[p] = p === 'Ra' || p === 'Ke' ? 'UNDEFINED' : dg === 'exalted' || dg === 'own' || dg === 'moolatrikona' ? 'JAGRAT' : dg === 'friend' || dg === 'greatFriend' || dg === 'neutral' ? 'SWAPNA' : 'SUSHUPTI'
  }

  // Dashas
  const charaYears = Array.from({ length: 12 }, (_, s) => {
    const lord = SIGN_LORD[s] as PlanetId
    const n = mod12(bodies[lord].sign - s)
    return n === 0 ? 12 : n
  })
  const dashas = {
    vimshottari: buildTree('vimshottari', jd, bodies.Mo.lon, settings, lagnaSign, charaYears),
    yogini: buildTree('yogini', jd, bodies.Mo.lon, settings, lagnaSign, charaYears),
    ashtottari: buildTree('ashtottari', jd, bodies.Mo.lon, settings, lagnaSign, charaYears),
    chara: buildTree('chara', jd, bodies.Mo.lon, settings, lagnaSign, charaYears),
  }

  const avSigns: Record<AvContributor | 'Ra' | 'Ke', number> = { As: lagnaSign, Su: bodies.Su.sign, Mo: bodies.Mo.sign, Ma: bodies.Ma.sign, Me: bodies.Me.sign, Ju: bodies.Ju.sign, Ve: bodies.Ve.sign, Sa: bodies.Sa.sign, Ra: bodies.Ra.sign, Ke: bodies.Ke.sign }

  // Strength (plausible magnitudes only)
  const shadbala = {} as Record<SevenPlanetId, ShadbalaPlanet>
  for (const p of SEVEN_PLANET_IDS) {
    const b = bodies[p]
    const r = (k: string, lo: number, hi: number): number => lo + (hi - lo) * hashNum(`${p}${k}${Math.floor(jd * 100)}`)
    const debilDist = Math.abs(norm(b.lon - EXALTATION[p].debilAbs + 180) - 180)
    const uchcha = debilDist / 3
    const digDist = Math.abs(norm(b.lon - norm(ascSid + 30 * (DIG_POINT[p] - 1)) + 180) - 180)
    const dig = (180 - digDist) / 3
    const saptavargajaByVarga = [r('s1', 5, 45), r('s2', 5, 45), r('s3', 5, 45), r('s7', 5, 45), r('s9', 5, 45), r('s12', 5, 45), r('s30', 5, 45)]
    const saptavargaja = saptavargajaByVarga.reduce((a, x) => a + x, 0)
    const ojayugma = r('oj', 0, 30)
    const kendradi = [1, 4, 7, 10].includes(houseOf[p]) ? 60 : [2, 5, 8, 11].includes(houseOf[p]) ? 30 : 15
    const drekkana = r('dr', 0, 15) > 7.5 ? 15 : 0
    const sthana = uchcha + saptavargaja + ojayugma + kendradi + drekkana
    const natonnata = r('na', 0, 60)
    const paksha = r('pa', 0, 60)
    const tribhaga = r('tr', 0, 60) > 30 ? 60 : 0
    const abda = r('ab', 0, 15) > 10 ? 15 : 0
    const masa = r('ma', 0, 30) > 20 ? 30 : 0
    const vara = r('va', 0, 45) > 30 ? 45 : 0
    const horaB = r('ho', 0, 60) > 40 ? 60 : 0
    const ayana = r('ay', 0, 60)
    const kala = natonnata + paksha + tribhaga + abda + masa + vara + horaB + ayana
    const cheshta = p === 'Su' || p === 'Mo' ? r('ch', 10, 50) : b.retrograde ? r('ch', 40, 60) : r('ch', 5, 45)
    const naisargika = NAISARGIKA[p]
    const drik = r('dk', -20, 20)
    const total = sthana + dig + kala + cheshta + naisargika + drik
    shadbala[p] = {
      uchcha, saptavargaja, saptavargajaByVarga, ojayugma, kendradi, drekkana, sthana, dig, natonnata, paksha, tribhaga, abda, masa, vara,
      hora: horaB, ayana, yuddha: 0, kala, cheshta, naisargika, drik, total, rupas: total / 60, required: REQUIRED[p], ratio: total / REQUIRED[p],
      ishta: Math.sqrt(uchcha * cheshta), kashta: Math.sqrt((60 - uchcha) * (60 - Math.min(60, cheshta))),
      cheshtaKendra: p === 'Su' || p === 'Mo' ? null : r('ck', 0, 180),
    }
  }
  const bhavaBala: BhavaBalaRow[] = madhyas.map((m, i) => {
    const sign = signOf(m)
    const r = (k: string, lo: number, hi: number): number => lo + (hi - lo) * hashNum(`bb${i}${k}${Math.floor(jd * 100)}`)
    const adhipati = shadbala[SIGN_LORD[sign] as SevenPlanetId].total
    const digB = r('d', 0, 60)
    const dr = r('r', -30, 45)
    const occ = r('o', 0, 30)
    const dn = r('n', 0, 15)
    return {
      bhava: i + 1, madhya: m, sign,
      digClass: (['nara', 'chatushpada', 'keeta', 'jalachara'] as const)[sign % 4] ?? 'nara',
      adhipati, dig: digB, drishti: dr, occupation: occ, dayNight: dn, total: adhipati + digB + dr + occ + dn,
    }
  })

  const warnings: ChartWarning[] = [
    { code: 'UNVERIFIED_RULE', severity: 'warning', message: 'Renderer mock data: approximate positions for UI development, not engine output.', source: 'renderer mock' },
    ...time.resolution.warnings,
  ]

  return {
    input,
    settings,
    time: time.resolution,
    meta: { appVersion: '0.1.0-mock', sweVersion: 'mock', tzdataVersion: 'mock', ephemerisFlag: 2, topocentric: false },
    ayanamsa: { mode: settings.core.ayanamsa.mode, seId: 1, trueDeg: ayan, meanDeg: ayan - 0.0047, displayDeg: ayan },
    bodies,
    lagna,
    houses: {
      wholeSign: { lagnaSign, cuspSigns: Array.from({ length: 12 }, (_, i) => mod12(lagnaSign + i)) },
      houseOf,
      bhava: { system: settings.core.houses.bhavaSystem, sandhis, madhyas, fallbackToPorphyry: false, warning: null },
      chalit: { system: settings.core.houses.bhavaSystem, bhavaOf: houseOf },
    },
    vargas: { charts, vargottama: { D9: vargottamaD9 }, shashtiamsa, vimshopaka, amsaGroups },
    dignity: { dignity, relationships: { natural: naturalRel, temporal, compound }, grahaAspects, rasiAspects, combustion, yuddha: [], yuddhaExcluded: [] },
    karakas: { scheme: settings.jaimini.karaka.scheme, assignments, byPlanet },
    arudhas: {
      padas, al: padas[0]?.sign ?? 0, ul: padas[11]?.sign ?? 0, ulHouse: 12,
      coLords: {
        scorpio: { sign: 7, lord: 'Ma', candidates: ['Ma', 'Ke'], rule: 'parashariSingle' },
        aquarius: { sign: 10, lord: 'Sa', candidates: ['Sa', 'Ra'], rule: 'parashariSingle' },
      },
    },
    specialLagnas: {
      sunriseJdUt: sr, elapsedMinutes: elapsedMin, ghatis: elapsedMin === null ? null : elapsedMin / 24, bhava, hora, ghati,
      varnadaSign: mod12(lagnaSign + 4), sree: norm(ascSid + 33.3), pranapada: norm(sunLon + 147.2),
    },
    upagrahas: {
      dhuma, vyatipata, parivesha, indrachapa, upaketu,
      gulika: sr === null ? null : { lon: gulikaLon, instantJdUt: sr + 0.3, portion: 6, night: false },
      mandi: sr === null ? null : { lon: mandiLon, instantJdUt: sr + 0.31, portion: 6, night: false },
      kaala: null, mrityu: null, ardhaprahara: null, yamaghantaka: null,
    },
    tara,
    avasthas: { baladi, jagradadi },
    dashas,
    panchanga: sunrise,
    ashtakavarga: ashtakavarga(avSigns, settings, input.timeKnown !== false),
    strength: { shadbala, bhavaBala, context: { abdaLord: 'Ju', masaLord: 'Ve', varaLord: sunrise.vara?.lord ?? null, horaLord: 'Me', birthTimeClass: sunrise.dayNight } },
    // IR-OV §4.1: from the Lagna under a known time; an unknown time's record is decided with its day (mockApi)
    ...(input.timeKnown === false ? {} : { bhavesha: mockBhavesha('lagna', lagnaSign, bodies) }),
    warnings,
  }
}

// ---------------------------------------------------------------------------------------------------
// Aṣṭakūṭa matching (mock of compatibility §1–§6; IPC computeMatch)
// ---------------------------------------------------------------------------------------------------
// The engine's tables, rules and formats (src/engine/matching.ts, kuja.ts), so the Compare route can be developed in
// the browser preview: the rule IDs, the basis strings and the doṣa exceptions are the ones model/compare.ts reads.
// test/ui/mock-api.test.ts checks the whole answer against the engine's computeMatch for the same charts (300 seeded
// pairs, three settings variants, unknown birth times among them). The charts themselves are this mock's approximate
// ones.

const VARNA_OF_SIGN: readonly Varna[] = ['Kshatriya', 'Vaishya', 'Shudra', 'Brahmin', 'Kshatriya', 'Vaishya', 'Shudra', 'Brahmin', 'Kshatriya', 'Vaishya', 'Shudra', 'Brahmin']
const VARNA_RANK: Readonly<Record<Varna, number>> = { Brahmin: 4, Kshatriya: 3, Vaishya: 2, Shudra: 1 }
const VASHYA_CLASSES: readonly VashyaClass[] = ['Chatushpada', 'Manava', 'Jalachara', 'Vanachara', 'Keeta']
const VASHYA_OF_SIGN: readonly VashyaClass[] = ['Chatushpada', 'Chatushpada', 'Manava', 'Jalachara', 'Vanachara', 'Manava', 'Manava', 'Keeta', 'Manava', 'Chatushpada', 'Manava', 'Jalachara']
const VASHYA_POINTS = [
  [2, 1, 1, 0, 1],
  [1, 2, 0.5, 0, 1],
  [1, 0.5, 2, 1, 1],
  [0, 0, 1, 2, 0],
  [1, 0, 1, 0, 2],
]
const YONI_OF_NAKSHATRA: readonly Yoni[] = [
  'Horse', 'Elephant', 'Sheep', 'Serpent', 'Serpent', 'Dog', 'Cat', 'Sheep', 'Cat', 'Rat', 'Rat', 'Cow', 'Buffalo',
  'Tiger', 'Buffalo', 'Tiger', 'Deer', 'Deer', 'Dog', 'Monkey', 'Mongoose', 'Monkey', 'Lion', 'Horse', 'Lion', 'Cow',
  'Elephant',
]
const YONIS: readonly Yoni[] = ['Horse', 'Elephant', 'Sheep', 'Serpent', 'Dog', 'Cat', 'Rat', 'Cow', 'Buffalo', 'Tiger', 'Deer', 'Monkey', 'Mongoose', 'Lion']
const YONI_POINTS = [
  [4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 1, 3, 2, 1],
  [2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0],
  [2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1],
  [3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2],
  [2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1],
  [2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1],
  [2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2],
  [1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1],
  [0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1],
  [1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1],
  [1, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1],
  [3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2],
  [2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2],
  [1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4],
]
const GANA_OF_NAKSHATRA: readonly Gana[] = [
  'Deva', 'Manushya', 'Rakshasa', 'Manushya', 'Deva', 'Manushya', 'Deva', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya',
  'Manushya', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya', 'Deva',
  'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya', 'Deva',
]
const NADI_OF_NAKSHATRA: readonly Nadi[] = [
  'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi',
  'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya',
  'Antya',
]
const GANAS: readonly Gana[] = ['Deva', 'Manushya', 'Rakshasa']
const GANA_TABLES: Readonly<Record<MatchingSettings['ashtakoota']['ganaTable'], { ruleId: string; points: number[][] }>> = {
  pitambara: { ruleId: 'KOOTA-GANA-PITAMBARA', points: [[6, 5, 1], [6, 6, 0], [0, 0, 6]] },
  daivajnaManohara: { ruleId: 'KOOTA-GANA-DM', points: [[6, 4, 2], [5, 6, 1], [0, 0, 6]] },
  transposed: { ruleId: 'KOOTA-GANA-TRANSPOSED', points: [[6, 6, 0], [5, 6, 0], [1, 0, 6]] },
}
const KOOTA_MAX: Readonly<Record<KootaName, number>> = { varna: 1, vashya: 2, tara: 3, yoni: 4, grahaMaitri: 5, gana: 6, bhakoot: 7, nadi: 8 }
const REL_LETTER: Readonly<Record<NaturalRelation, 'F' | 'N' | 'E'>> = { friend: 'F', neutral: 'N', enemy: 'E' }
const MAITRI_POINTS: Readonly<Record<string, number>> = { FF: 5, FN: 4, NF: 4, NN: 3, FE: 1, EF: 1, NE: 0.5, EN: 0.5, EE: 0 }

/** A cell of a table the indices are known to fit (the tables are complete). */
function cellOf(t: readonly (readonly number[])[], r: number, c: number): number {
  return t[r]?.[c] ?? Number.NaN
}

/** compatibility §1: the Moon profile from the sidereal Moon longitude. */
export function mockMoonProfile(moonLon: number): MoonProfile {
  const lon = norm(moonLon)
  const sign = signOf(lon)
  const q = Math.floor((lon * 108) / 360)
  const nakshatra = Math.floor(q / 4)
  const navamsaSign = q % 12
  const d = lon - 30 * sign
  const vashya: VashyaClass = sign === 8 ? (d < 15 ? 'Manava' : 'Chatushpada') : sign === 9 ? (d < 15 ? 'Chatushpada' : 'Jalachara') : VASHYA_OF_SIGN[sign]!
  return {
    lon, sign, nakshatra, pada: (q % 4) + 1, navamsaSign,
    signLord: SIGN_LORD[sign] as SevenPlanetId, navamsaLord: SIGN_LORD[navamsaSign] as SevenPlanetId,
    varna: VARNA_OF_SIGN[sign]!, vashya, yoni: YONI_OF_NAKSHATRA[nakshatra]!, gana: GANA_OF_NAKSHATRA[nakshatra]!, nadi: NADI_OF_NAKSHATRA[nakshatra]!,
  }
}

const taraRem = (from: number, to: number): number => ((((to - from) % 27) + 27) % 27) % 9 + 1
const lordsFriendly = (p: SevenPlanetId, q: SevenPlanetId): boolean => p === q || (natural(p, q) === 'friend' && natural(q, p) === 'friend')

/** compatibility §2: the eight kūṭas, in kūṭa order. */
export function mockAshtakoota(b: MoonProfile, g: MoonProfile, s: CalcSettings): Record<KootaName, KootaPoints> {
  const a = s.matching.ashtakoota
  const k = (name: KootaName, points: number, basis: string, ruleId: string): KootaPoints => ({ max: KOOTA_MAX[name], points, basis, ruleId })
  const rb = VARNA_RANK[b.varna]
  const rg = VARNA_RANK[g.varna]
  const rBg = taraRem(b.nakshatra, g.nakshatra)
  const rGb = taraRem(g.nakshatra, b.nakshatra)
  const bad = (r: number): boolean => r === 3 || r === 5 || r === 7
  const cBg = mod12(g.sign - b.sign) + 1
  const cGb = mod12(b.sign - g.sign) + 1
  const gt = GANA_TABLES[a.ganaTable]
  const p = b.signLord
  const q = g.signLord
  const x = REL_LETTER[natural(p, q)]
  const y = REL_LETTER[natural(q, p)]
  return {
    varna: k('varna', rg > rb ? 1 : rg < rb ? 0 : a.varnaSame === 'full' ? 1 : 0.5, `${b.varna}/${g.varna}`, a.varnaSame === 'full' ? 'KOOTA-VARNA-MC' : 'KOOTA-VARNA-MC-HALF'),
    vashya: k('vashya', cellOf(VASHYA_POINTS, VASHYA_CLASSES.indexOf(b.vashya), VASHYA_CLASSES.indexOf(g.vashya)), `${b.vashya}/${g.vashya}`, 'KOOTA-VASHYA-5CLASS'),
    tara:
      a.taraDirection === 'both'
        ? k('tara', (bad(rBg) ? 0 : 1.5) + (bad(rGb) ? 0 : 1.5), `${rBg}/${rGb}`, 'KOOTA-TARA-BOTH')
        : k('tara', rBg === 1 || bad(rBg) ? 0 : 3, `${rBg}/${rGb}`, 'KOOTA-TARA-BRIDE-TO-GROOM'),
    yoni: k('yoni', cellOf(YONI_POINTS, YONIS.indexOf(b.yoni), YONIS.indexOf(g.yoni)), `${b.yoni}/${g.yoni}`, 'KOOTA-YONI-14'),
    grahaMaitri: p === q ? k('grahaMaitri', 5, `${p}/${q} same`, 'KOOTA-MAITRI-NAISARGIKA') : k('grahaMaitri', MAITRI_POINTS[x + y]!, `${p}/${q} ${x}/${y}`, 'KOOTA-MAITRI-NAISARGIKA'),
    gana: k('gana', cellOf(gt.points, GANAS.indexOf(b.gana), GANAS.indexOf(g.gana)), `${b.gana}/${g.gana}`, gt.ruleId),
    bhakoot: k('bhakoot', [2, 12, 5, 9, 6, 8].includes(cBg) ? 0 : 7, `${cBg}/${cGb}`, 'KOOTA-BHAKOOT-MC'),
    nadi: k('nadi', b.nadi === g.nadi ? 0 : 8, `${b.nadi}/${g.nadi}`, 'KOOTA-NADI-MC'),
  }
}

const KUJA_HOUSES: Readonly<Record<MatchingSettings['kuja']['houseSet'], number[]>> = { lagneVyaye: [1, 4, 7, 8, 12], dhaneVyaye: [2, 4, 7, 8, 12], union: [1, 2, 4, 7, 8, 12] }
const MC_6_37 = 'Muhurta Chintamani 6.37'
const MC_6_32 = 'Muhurta Chintamani 6.32'

/** compatibility §4.4 in catalog order: rule ID, source, and when it holds (Mars's house h and sign s; Ju, Me, Mo signs). */
const KUJA_RULES: readonly { value: KujaCancellationValue; ruleId: string; source: string; holds: (h: number, s: number, f: { ju: number; me: number; mo: number }) => boolean }[] = [
  { value: 'houseSign', ruleId: 'KUJA-X-HOUSE-SIGN', source: 'B. V. Raman, Muhurtha (1948) pp. 99-100', holds: (h, s) => (h === 2 && [2, 5].includes(s)) || (h === 4 && [0, 7].includes(s)) || (h === 7 && [3, 9].includes(s)) || (h === 8 && [8, 11].includes(s)) || (h === 12 && [1, 6].includes(s)) },
  { value: 'leoAquarius', ruleId: 'KUJA-X-LEO-AQ', source: 'B. V. Raman, Muhurtha (1948) p. 100', holds: (_h, s) => [4, 10].includes(s) },
  { value: 'ownExalt', ruleId: 'KUJA-X-OWN-EXALT', source: 'Trivedi, An Insight into Kuja Dosha p. 103', holds: (_h, s) => [0, 7, 9].includes(s) },
  { value: 'yutiJupiterMoon', ruleId: 'KUJA-X-YUTI-JU-MO', source: 'B. V. Raman, Muhurtha (1948) p. 100', holds: (_h, s, f) => f.ju === s || f.mo === s },
  // Whole-sign conjunction, or full graha drishti (Jupiter 5th, 7th, 9th; Mercury 7th).
  { value: 'jupiterMercury', ruleId: 'KUJA-X-JU-ME', source: 'Jataka Chandrika (Kalidasa) in Trivedi p. 104', holds: (_h, s, f) => f.ju === s || f.me === s || [4, 6, 8].includes(mod12(s - f.ju)) || mod12(s - f.me) === 6 },
  { value: 'cancerLeo', ruleId: 'KUJA-X-CN-LE', source: 'Trivedi, An Insight into Kuja Dosha p. 103', holds: (_h, s) => [3, 4].includes(s) },
  { value: 'parijata', ruleId: 'KUJA-X-PARIJATA', source: 'Muhurta Parijata in Trivedi p. 104', holds: (h, s) => (h === 1 && s === 0) || (h === 4 && s === 7) || (h === 7 && s === 9) || (h === 8 && s === 3) || (h === 12 && s === 8) },
  { value: 'pisAqMc', ruleId: 'KUJA-X-7PI-8AQ', source: 'Trivedi p. 104 (attributed to Muhurta Chintamani; not found there)', holds: (h, s) => (h === 7 && s === 11) || (h === 8 && s === 10) },
]

type Tri = boolean | null
const agree = (all: boolean, none: boolean): Tri => (all ? true : none ? false : null)
const triOr = (x: Tri, y: Tri): Tri => (x === true || y === true ? true : x === false && y === false ? false : null)
const triAnd = (x: Tri, y: Tri): Tri => (x === false || y === false ? false : x === true && y === true ? true : null)

/** compatibility §4.3: the signs an arc [lo, hi] passes through, ascending. */
function arcSigns(lo: number, hi: number): number[] {
  const out = new Set<number>()
  for (let k = Math.floor(lo / 30); k <= Math.floor(hi / 30); k++) out.add(mod12(k))
  return [...out].sort((a, b) => a - b)
}

/**
 * compatibility §4.5–§4.6 (mock of engine/kuja.ts `assessKuja`): Mars's house from each reference over every
 * possibility of the birth day (the Moon's signs and the arcs of Mars, Venus, Jupiter and Mercury for an unknown time,
 * else the one chart); a reference that needs the birth time (the Lagna, or every one in the bhāva calita) takes all
 * twelve houses. Also has(P) and cancelled(P), the partner values the match reads.
 */
function mockKuja(chart: ChartResult, s: CalcSettings): { result: KujaResult; has: Tri; cancelled: Tri } {
  const k = s.matching.kuja
  const houses = KUJA_HOUSES[k.houseSet]
  const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
  const known = chart.input.timeKnown !== false
  const u = known ? null : (chart.unknownTime ?? null)
  const rules = KUJA_RULES.filter((r) => k.cancellations.includes(r.value))
  const references = (['As', 'Mo', 'Ve'] as const).filter((r) => k.references.includes(r))
  const unavailable = known ? [] : references.filter((r) => u === null || k.houseBasis === 'chalit' || r === 'As')
  const byReference: KujaResult['byReference'] = {}
  const sg = { As: chart.houses.wholeSign.lagnaSign, Mo: chart.bodies.Mo.sign, Ve: chart.bodies.Ve.sign, Ma: chart.bodies.Ma.sign, Ju: chart.bodies.Ju.sign, Me: chart.bodies.Me.sign }
  if (!known && u === null) {
    for (const r of references) byReference[r] = { houses: [...ALL], inSet: null, cancelledBy: [], cancelled: rules.length > 0 ? null : false }
    // §4.5 `holds` 'sometimes': with every house and sign possible each rule holds somewhere, and from no reference always.
    const cancellations = rules.map((ru) => ({ ruleId: ru.ruleId, source: ru.source, applies: false, references: [], holds: 'sometimes' as const }))
    return { result: { houseSet: k.houseSet, houseBasis: k.houseBasis, houses, references, unavailable, byReference, cancellations }, has: null, cancelled: null }
  }
  const arc = (p: 'Ma' | 'Ve' | 'Ju' | 'Me'): number[] => (u ? arcSigns(u.arcs[p].lo, u.arcs[p].hi) : [sg[p]])
  const S = { Mo: u ? [...new Set(u.moonSigns.map((a) => a.value))].sort((a, b) => a - b) : [sg.Mo], Ma: arc('Ma'), Ve: arc('Ve'), Ju: arc('Ju'), Me: arc('Me') }
  const bhava = chart.houses.chalit.bhavaOf
  const houseFrom = (r: KujaReference, x: { Ma: number; Mo: number; Ve: number }): number =>
    k.houseBasis === 'wholeSign' ? mod12(x.Ma - (r === 'As' ? sg.As : x[r])) + 1 : mod12(bhava.Ma - (r === 'As' ? 1 : bhava[r])) + 1
  const acc = new Map(references.map((r) => [r, { houses: new Set<number>(), anyIn: false, anyOut: false, allHold: rules.map(() => true), anyCovered: false, anyUncovered: false }]))
  // Per enabled rule: held in some in-set pair of some reference (§4.5 `holds`).
  const anyHold = rules.map(() => false)
  let hasAll = true
  let hasNone = true
  let failAll = true
  let failNone = true
  for (const mo of S.Mo)
    for (const ma of S.Ma)
      for (const ve of S.Ve)
        for (const ju of S.Ju)
          for (const me of S.Me) {
            let canHas = false
            let mustHas = false
            let canFail = false
            let mustFail = false
            for (const r of references) {
              const a = acc.get(r)!
              let allIn = true
              let allInUncovered = true
              for (const h of unavailable.includes(r) ? ALL : [houseFrom(r, { Ma: ma, Mo: mo, Ve: ve })]) {
                a.houses.add(h)
                if (!houses.includes(h)) {
                  a.anyOut = true
                  allIn = false
                  allInUncovered = false
                  continue
                }
                a.anyIn = true
                canHas = true
                let covered = false
                rules.forEach((ru, i) => {
                  if (ru.holds(h, ma, { ju, me, mo })) {
                    covered = true
                    anyHold[i] = true
                  } else a.allHold[i] = false
                })
                if (covered) {
                  a.anyCovered = true
                  allInUncovered = false
                } else {
                  a.anyUncovered = true
                  canFail = true
                }
              }
              if (allIn) mustHas = true
              if (allInUncovered) mustFail = true
            }
            if (!mustHas) hasAll = false
            if (canHas) hasNone = false
            if (!mustFail) failAll = false
            if (canFail) failNone = false
          }
  for (const r of references) {
    const a = acc.get(r)!
    byReference[r] = {
      houses: [...a.houses].sort((x, y) => x - y),
      inSet: agree(a.anyIn && !a.anyOut, !a.anyIn),
      cancelledBy: a.anyIn ? rules.filter((_, i) => a.allHold[i]).map((ru) => ru.ruleId) : [],
      cancelled: agree(a.anyCovered && !a.anyUncovered, !a.anyCovered),
    }
  }
  const cancellations = rules.map((ru, i) => {
    const refs = references.filter((r) => byReference[r]?.cancelledBy.includes(ru.ruleId) === true)
    const holds: KujaCancellationExtent = refs.length > 0 ? 'always' : anyHold[i] === true ? 'sometimes' : 'never'
    return { ruleId: ru.ruleId, source: ru.source, applies: refs.length > 0, references: refs, holds }
  })
  return { result: { houseSet: k.houseSet, houseBasis: k.houseBasis, houses, references, unavailable, byReference, cancellations }, has: agree(hasAll, hasNone), cancelled: agree(failNone, failAll) }
}

/** compatibility §3.4 part(P): references in the set, "?" where undetermined, or "-". */
function kujaPart(k: KujaResult): string {
  const parts = k.references.flatMap((r) => {
    const x = k.byReference[r]
    return x === undefined || x.inSet === false ? [] : [x.inSet === true ? r : `${r}?`]
  })
  return parts.length ? parts.join(',') : '-'
}

function exceptionsOf<V extends string>(catalog: readonly { value: V; ruleId: string; source: string }[], enabled: readonly V[], applies: (v: V) => boolean): Omit<MoonDoshaException, 'varies'>[] {
  return catalog.filter((r) => enabled.includes(r.value)).map((r) => ({ ruleId: r.ruleId, source: r.source, applies: applies(r.value) }))
}

/** compatibility §5 (mock): MATCH_TIME_UNKNOWN for an unknown birth time, else MATCH_NEAR_BOUNDARY within 10′. */
function matchWarning(role: 'bride' | 'groom', chart: ChartResult, p: MoonProfile, kuja: KujaResult): ChartWarning | null {
  if (chart.input.timeKnown === false) {
    const u = chart.unknownTime ?? null
    const signs = u === null ? null : u.moonSigns.length
    const naks = u === null ? null : u.moonNakshatras.length
    const parts = [naks !== null && naks > 1 ? `${naks} nakṣatras` : '', signs !== null && signs > 1 ? `${signs} signs` : ''].filter(Boolean)
    // One sign and one nakṣatra all day: a nakṣatra that holds a vaśya half point (255°, 285°) is almost surely crossed.
    const halves = [255, 285].some((x) => (40 * p.nakshatra) / 3 < x && x < (40 * (p.nakshatra + 1)) / 3)
    const detail =
      u === null
        ? 'the kūṭas use the Moon at the time taken as a working assumption for that day, so the kūṭa scores may differ.'
        : parts.length
          ? `the Moon passes through ${parts.join(' and ')} during that day, so the kūṭa scores may differ.`
          : halves
            ? 'the Moon stays in one sign and one nakṣatra during that day, but moves through its pādas and almost certainly across its vaśya half point, so the vaśya score and the doṣa exceptions may differ.'
            : 'the Moon stays in one sign and one nakṣatra during that day, but moves through its pādas, so the doṣa exceptions may differ.'
    // compatibility §5.2: which references were not assessed, and from which the natal Kuja may change during the day.
    const NAMES = { Mo: 'the Moon', Ve: 'Venus' } as const
    const changing = (['Mo', 'Ve'] as const).filter((r) => {
      const x = kuja.byReference[r]
      return kuja.references.includes(r) && !kuja.unavailable.includes(r) && x !== undefined && (x.inSet === null || (x.inSet === true && x.cancelled === null))
    })
    const names = changing.map((r) => NAMES[r]).join(' and ')
    const k =
      kuja.houseBasis === 'chalit'
        ? 'Kuja doṣa is not assessed: the bhāva calita needs the birth time.'
        : u === null
          ? "Kuja doṣa is not assessed: the planets' signs during that day are not known."
          : kuja.unavailable.includes('As')
            ? changing.length > 0
              ? `Kuja doṣa from the Lagna is not assessed, and from ${names} it may change during that day.`
              : 'Kuja doṣa from the Lagna is not assessed.'
            : changing.length > 0
              ? `Kuja doṣa from ${names} may change during that day.`
              : ''
    return { code: 'MATCH_TIME_UNKNOWN', severity: 'warning', message: `The ${role}'s birth time is unknown; ${detail}${k === '' ? '' : ` ${k}`}`, source: 'compatibility §5.2', data: { partner: role, moonSigns: signs, moonNakshatras: naks } }
  }
  const bounds = [...Array.from({ length: 27 }, (_, i) => (40 * i) / 3), ...Array.from({ length: 12 }, (_, i) => 30 * i), 255, 285]
  let best = 0
  let dist = Infinity
  for (const x of bounds) {
    const a = Math.abs(p.lon - x)
    const d = Math.min(a, 360 - a)
    if (d < dist) [best, dist] = [x, d]
  }
  const arcmin = dist * 60
  if (!(arcmin < 10)) return null
  const ahead = norm(best - p.lon)
  const before = ahead > 0 && ahead < 180
  const whole = (x: number): boolean => Math.abs(x - Math.round(x)) < 1e-9
  const key = best === 255 || best === 285 ? 'vashyaHalf' : whole(best / 30) ? (whole((best * 3) / 40) ? 'sign+nakshatra' : 'sign') : 'nakshatra'
  const kind = { vashyaHalf: 'vaśya half-sign', 'sign+nakshatra': 'sign and nakṣatra', sign: 'sign', nakshatra: 'nakṣatra' }[key]
  const t = (arcmin * 24) / Math.max(chart.bodies.Mo.speedLon, 1e-6)
  const n = Math.floor(t + 0.5)
  const when = t < 1 ? 'less than a minute' : `about ${n} ${n === 1 ? 'minute' : 'minutes'}`
  const total = Math.round(best * 60) % 21600
  const at = `${SIGN_ABBR_EN[Math.floor(total / 1800)] ?? ''} ${String(Math.floor((total % 1800) / 60)).padStart(2, '0')}°${String(total % 60).padStart(2, '0')}′`
  const arcText = arcmin < 0.1 ? 'less than 0.1′' : `${(Math.trunc(arcmin * 10) / 10).toFixed(1)}′`
  return {
    code: 'MATCH_NEAR_BOUNDARY',
    severity: 'warning',
    message: `The ${role}'s Moon is ${arcText} ${before ? 'before' : 'past'} the ${kind} boundary at ${at}; a birth time ${when} ${before ? 'later' : 'earlier'} would put it on the other side, which could change ${kind === 'vaśya half-sign' ? 'the vaśya score' : 'the kūṭa scores'}.`,
    source: 'compatibility §5.1',
    data: { partner: role, moonLon: p.lon, boundaryLon: best, kind: key, arcmin },
  }
}

const NADI_X = [
  { value: 'rashiAikya' as const, ruleId: 'NADI-X-RASHI-AIKYA', source: MC_6_37 },
  { value: 'nakshatraAikya' as const, ruleId: 'NADI-X-NAKSHATRA-AIKYA', source: MC_6_37 },
  { value: 'padaBheda' as const, ruleId: 'NADI-X-PADA-BHEDA', source: MC_6_37 },
]
const BHAKOOT_X = [
  { value: 'ekadhipatya' as const, ruleId: 'BHAKOOT-X-EKADHIPATYA', source: MC_6_32 },
  { value: 'rashishaMaitri' as const, ruleId: 'BHAKOOT-X-RASHISHA-MAITRI', source: MC_6_32 },
  { value: 'amsheshaMaitri' as const, ruleId: 'BHAKOOT-X-AMSHESHA-MAITRI', source: 'Vasishtha (Jaganmohana) in Muhurta Chintamani 6.32 commentary' },
  { value: 'amsheshaBalaMaitri' as const, ruleId: 'BHAKOOT-X-AMSHESHA-BALA-MAITRI', source: MC_6_32 },
  { value: 'taraShuddhi' as const, ruleId: 'BHAKOOT-X-TARA-SHUDDHI', source: MC_6_32 },
  { value: 'rashiVashya' as const, ruleId: 'BHAKOOT-X-RASHI-VASHYA', source: 'Muhurta Chintamani 6.32 (reading of Tiwari)' },
  { value: 'mitraShadashtaka' as const, ruleId: 'BHAKOOT-X-MITRA-SHADASHTAKA', source: 'Jaganmohana in Muhurta Chintamani 6.32 commentary' },
  { value: 'shubhaDvirdvadasha' as const, ruleId: 'BHAKOOT-X-SHUBHA-DVIRDVADASHA', source: 'Vasishtha and Kashyapa (Jaganmohana) in Muhurta Chintamani 6.32 commentary' },
]
const GANA_X = [
  { value: 'lordsMaitri' as const, ruleId: 'GANA-X-LORDS-MAITRI', source: 'Muhurta Chintamani 6.33' },
  { value: 'garga' as const, ruleId: 'GANA-X-GARGA', source: 'Garga in Muhurta Chintamani 6.30 commentary' },
  { value: 'rashiAikya' as const, ruleId: 'GANA-X-RASHI-AIKYA', source: MC_6_37 },
]

/** compatibility §3.2 `strong`: graha L in sign s is in its exaltation sign or one of its own signs. */
const strongIn = (lord: SevenPlanetId, sign: number): boolean => sign === EXALTATION[lord].sign || OWN_SIGNS[lord].includes(sign)

/** compatibility §3.1 Nāḍī doṣa of one pair of Moon profiles. */
function mockNadiDosha(b: MoonProfile, g: MoonProfile, kootas: Record<KootaName, KootaPoints>, s: CalcSettings): MoonDoshaAtMoons {
  const present = b.nadi === g.nadi
  const exceptions = !present
    ? []
    : exceptionsOf(NADI_X, s.matching.doshas.nadiExceptions, (v) =>
        v === 'rashiAikya' ? b.sign === g.sign && b.nakshatra !== g.nakshatra : v === 'nakshatraAikya' ? b.nakshatra === g.nakshatra && b.sign !== g.sign : b.nakshatra === g.nakshatra && b.sign === g.sign && b.pada !== g.pada,
      )
  return { ruleId: 'DOSHA-NADI', present, basis: kootas.nadi.basis, exceptions }
}

/** compatibility §3.2 Bhakūṭa doṣa of one pair, each Moon profile with `strong` of its navāṃśa lord; every exception needs nāḍī-śuddhi. */
function mockBhakootDosha(b: MoonProfile, bStrong: boolean, g: MoonProfile, gStrong: boolean, kootas: Record<KootaName, KootaPoints>, s: CalcSettings): MoonDoshaAtMoons {
  const present = kootas.bhakoot.points === 0
  const nadiShuddhi = b.nadi !== g.nadi
  const rBg = taraRem(b.nakshatra, g.nakshatra)
  const rGb = taraRem(g.nakshatra, b.nakshatra)
  const cBg = mod12(g.sign - b.sign) + 1
  const pair = (list: readonly [number, number][]): boolean => list.some(([x, y]) => (x === b.sign && y === g.sign) || (x === g.sign && y === b.sign))
  const shuddha = (r: number): boolean => [2, 4, 6, 8, 9].includes(r)
  const applies: Record<BhakootExceptionValue, () => boolean> = {
    ekadhipatya: () => b.signLord === g.signLord,
    rashishaMaitri: () => b.signLord !== g.signLord && lordsFriendly(b.signLord, g.signLord),
    amsheshaMaitri: () => lordsFriendly(b.navamsaLord, g.navamsaLord),
    amsheshaBalaMaitri: () => lordsFriendly(b.navamsaLord, g.navamsaLord) && bStrong && gStrong,
    taraShuddhi: () => shuddha(rBg) && shuddha(rGb),
    rashiVashya: () => kootas.vashya.points === 2,
    mitraShadashtaka: () => (cBg === 6 || cBg === 8) && pair([[7, 0], [1, 6], [3, 8], [11, 4], [9, 2], [5, 10]]),
    shubhaDvirdvadasha: () => (cBg === 2 || cBg === 12) && pair([[11, 0], [1, 2], [3, 4], [5, 6], [7, 8], [9, 10]]),
  }
  return { ruleId: 'DOSHA-BHAKOOT', present, basis: kootas.bhakoot.basis, exceptions: !present ? [] : exceptionsOf(BHAKOOT_X, s.matching.doshas.bhakootExceptions, (v) => nadiShuddhi && applies[v]()) }
}

/** compatibility §3.3 Gaṇa doṣa of one pair: exactly one partner Rākṣasa. */
function mockGanaDosha(b: MoonProfile, g: MoonProfile, kootas: Record<KootaName, KootaPoints>, s: CalcSettings): MoonDoshaAtMoons {
  const present = (b.gana === 'Rakshasa') !== (g.gana === 'Rakshasa')
  const exceptions = !present
    ? []
    : exceptionsOf(GANA_X, s.matching.doshas.ganaExceptions, (v) =>
        v === 'lordsMaitri' ? lordsFriendly(b.signLord, g.signLord) && lordsFriendly(b.navamsaLord, g.navamsaLord) : v === 'garga' ? lordsFriendly(b.signLord, g.signLord) && kootas.bhakoot.points === 7 : b.sign === g.sign && b.nakshatra !== g.nakshatra,
      )
  return { ruleId: 'DOSHA-GANA', present, basis: kootas.gana.basis, exceptions }
}

/** compatibility §5.2.1 Moon cells: the pāda starts 10·k/3 (multiply first) and the vaśya half points 255°, 285°, then 360. */
const MOON_CELL_EDGES: readonly number[] = (() => {
  const out: number[] = []
  for (let k = 0; k < 108; k++) out.push((10 * k) / 3)
  out.push(255, 285)
  return [...out.sort((x, y) => x - y), 360]
})()
/** Each cell's profile, at its midpoint (a float boundary never decides it). */
const MOON_CELLS: readonly MoonProfile[] = MOON_CELL_EDGES.slice(0, -1).map((lo, c) => mockMoonProfile(norm((lo + MOON_CELL_EDGES[c + 1]!) / 2)))

/** compatibility §5.2.1 (UT-7.1(b), a direct arc): the profiles of the Moon cells met by `[lo, hi)`, in cell order. */
function moonCellsOfArc(lo: number, hi: number): MoonProfile[] {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || !(hi > lo) || !(hi - lo < 360)) throw new RangeError(`mock matching: invalid Moon arc [${lo}, ${hi})`)
  const out = new Set<number>()
  for (let n = Math.floor(lo / 360) - 1; n <= Math.floor(hi / 360); n++)
    for (let c = 0; c < MOON_CELLS.length; c++) if (MOON_CELL_EDGES[c]! + 360 * n < hi && MOON_CELL_EDGES[c + 1]! + 360 * n > lo) out.add(c)
  return [...out].sort((x, y) => x - y).map((c) => MOON_CELLS[c]!)
}

/** An unknown-time chart's touched Moon cells (every cell without its `unknownTime` record); null for a known time. */
function dayCells(chart: ChartResult): readonly MoonProfile[] | null {
  if (chart.input.timeKnown !== false) return null
  const u = chart.unknownTime ?? null
  return u === null ? MOON_CELLS : moonCellsOfArc(u.arcs.Mo.lo, u.arcs.Mo.hi)
}

/** compatibility §5.2.1 possibilities of a partner: Moon profiles, each with the values `strong` of its navāṃśa lord takes. */
function moonPossibilities(chart: ChartResult): { profile: MoonProfile; strong: readonly boolean[] }[] {
  const cells = dayCells(chart)
  if (cells === null) {
    const profile = mockMoonProfile(chart.bodies.Mo.lon)
    return [{ profile, strong: [strongIn(profile.navamsaLord, chart.bodies[profile.navamsaLord].sign)] }]
  }
  const u = chart.unknownTime ?? null
  return cells.map((profile) => {
    const L = profile.navamsaLord
    const signs = L === 'Mo' ? [profile.sign] : u === null ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : arcSigns(u.arcs[L].lo, u.arcs[L].hi)
    return { profile, strong: [...new Set(signs.map((x) => strongIn(L, x)))] }
  })
}

/** compatibility §5.2.1 `MoonProfile.open`: each field true iff the partner's touched cells disagree on it. */
function profileOpen(cells: readonly MoonProfile[]): MoonProfileOpen {
  const open = (k: keyof MoonProfileOpen): boolean => new Set(cells.map((c) => c[k])).size > 1
  return {
    sign: open('sign'),
    nakshatra: open('nakshatra'),
    pada: open('pada'),
    navamsaSign: open('navamsaSign'),
    signLord: open('signLord'),
    navamsaLord: open('navamsaLord'),
    varna: open('varna'),
    vashya: open('vashya'),
    yoni: open('yoni'),
    gana: open('gana'),
    nadi: open('nadi'),
  }
}

/**
 * compatibility §5.2.1 over every pair (bride possibility, groom possibility): per kūṭa whether its points vary, the
 * total, `meets`, and per Moon-read doṣa whether `present` varies and, over the pairs with it present, each exception's
 * `applies`.
 */
function mockDeterminacy(bride: ChartResult, groom: ChartResult, s: CalcSettings): { kootas: Record<KootaName, boolean>; total: boolean; meets: boolean; doshas: Map<string, { present: boolean; exceptions: Map<string, boolean> }> } {
  const names = Object.keys(KOOTA_MAX) as KootaName[]
  const points = new Map(names.map((k) => [k, new Set<number>()]))
  const totals = new Set<number>()
  const meets = new Set<boolean>()
  const doshas = new Map<string, { present: Set<boolean>; exceptions: Map<string, Set<boolean>> }>()
  const see = (dosha: MoonDoshaAtMoons): void => {
    let seen = doshas.get(dosha.ruleId)
    if (seen === undefined) doshas.set(dosha.ruleId, (seen = { present: new Set(), exceptions: new Map() }))
    seen.present.add(dosha.present === true)
    for (const x of dosha.exceptions) {
      let a = seen.exceptions.get(x.ruleId)
      if (a === undefined) seen.exceptions.set(x.ruleId, (a = new Set()))
      a.add(x.applies === true)
    }
  }
  for (const pb of moonPossibilities(bride))
    for (const pg of moonPossibilities(groom)) {
      const kootas = mockAshtakoota(pb.profile, pg.profile, s)
      for (const k of names) points.get(k)!.add(kootas[k].points)
      const total = names.reduce((sum, k) => sum + kootas[k].points, 0)
      totals.add(total)
      meets.add(total >= 18)
      see(mockNadiDosha(pb.profile, pg.profile, kootas, s))
      see(mockGanaDosha(pb.profile, pg.profile, kootas, s))
      for (const sb of pb.strong) for (const sg of pg.strong) see(mockBhakootDosha(pb.profile, sb, pg.profile, sg, kootas, s))
    }
  const many = (x: Set<unknown>): boolean => x.size > 1
  return {
    kootas: Object.fromEntries(names.map((k) => [k, many(points.get(k)!)])) as Record<KootaName, boolean>,
    total: many(totals),
    meets: many(meets),
    doshas: new Map([...doshas].map(([id, seen]) => [id, { present: many(seen.present), exceptions: new Map([...seen.exceptions].map(([x, a]) => [x, many(a)])) }])),
  }
}

/** IPC computeMatch (mock of compatibility §6): the two charts' Moons, the kūṭas, the doṣas apart, each partner's Kuja, and what the birth days change (§5.2.1). */
export function mockMatch(bride: ChartResult, groom: ChartResult, s: CalcSettings): MatchResult {
  const b = mockMoonProfile(bride.bodies.Mo.lon)
  const g = mockMoonProfile(groom.bodies.Mo.lon)
  const kootas = mockAshtakoota(b, g, s)
  const total = (Object.keys(KOOTA_MAX) as KootaName[]).reduce((sum, k) => sum + kootas[k].points, 0)
  const kb = mockKuja(bride, s)
  const kg = mockKuja(groom, s)
  const d = mockDeterminacy(bride, groom, s)
  const marked = (dosha: MoonDoshaAtMoons): MoonDosha => {
    const seen = d.doshas.get(dosha.ruleId)
    if (seen === undefined) throw new Error(`mock matching: no determinacy for ${dosha.ruleId}`)
    return { ...dosha, varies: seen.present, exceptions: dosha.exceptions.map((x) => ({ ...x, varies: seen.exceptions.get(x.ruleId) ?? false })) }
  }
  const withOpen = (chart: ChartResult, p: MoonProfile): MoonProfile => {
    const cells = dayCells(chart)
    return cells === null ? p : { ...p, open: profileOpen(cells) }
  }
  const kujaPresent = triOr(kb.has, kg.has)
  const kuja: KujaDosha = {
    ruleId: 'DOSHA-KUJA',
    present: kujaPresent,
    basis: `${kujaPart(kb.result)}/${kujaPart(kg.result)}`,
    exceptions:
      kujaPresent === false
        ? []
        : [
            { ruleId: 'KUJA-X-SAMYA', source: 'B. V. Raman, Muhurtha (1948) p. 99', applies: triAnd(kb.has, kg.has) },
            { ruleId: 'KUJA-X-NATAL-CANCELLED', source: 'natal Kuja cancellations (compatibility §4.4)', applies: triAnd(kb.cancelled, kg.cancelled) },
          ],
  }
  // The chart's own `strong` of each navāṃśa lord (its D1 sign), as the engine's bhakūṭa doṣa reads it.
  const bStrong = strongIn(b.navamsaLord, bride.bodies[b.navamsaLord].sign)
  const gStrong = strongIn(g.navamsaLord, groom.bodies[g.navamsaLord].sign)
  return {
    profiles: { bride: withOpen(bride, b), groom: withOpen(groom, g) },
    kootas: Object.fromEntries((Object.keys(KOOTA_MAX) as KootaName[]).map((k): [KootaName, KootaScore] => [k, { ...kootas[k], varies: d.kootas[k] }])) as Record<KootaName, KootaScore>,
    total,
    totalVaries: d.total,
    max: 36,
    partial: true,
    threshold: { value: 18, meets: total >= 18, meetsVaries: d.meets },
    doshas: [marked(mockNadiDosha(b, g, kootas, s)), marked(mockBhakootDosha(b, bStrong, g, gStrong, kootas, s)), marked(mockGanaDosha(b, g, kootas, s)), kuja],
    kuja: { bride: kb.result, groom: kg.result },
    warnings: [matchWarning('bride', bride, b, kb.result), matchWarning('groom', groom, g, kg.result)].filter((w): w is ChartWarning => w !== null),
  }
}
