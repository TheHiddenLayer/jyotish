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
  SIGN_LORD,
  VIMSHOTTARI_ORDER,
  VIMSHOTTARI_YEARS,
  nakshatraLord,
} from '@shared/constants'
import type {
  AshtakavargaResult,
  AvContributor,
  BhavaBalaRow,
  BirthPanchanga,
  BodyPosition,
  CalcSettings,
  ChartInput,
  ChartResult,
  ChartWarning,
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
  VargaChart,
  VargaKey,
  VargaPointId,
  VargaPosition,
  VimshopakaScheme,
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
const CHOG: Record<SevenPlanetId, 'Udveg' | 'Amrit' | 'Rog' | 'Labh' | 'Shubh' | 'Chal' | 'Kaal'> = {
  Su: 'Udveg', Mo: 'Amrit', Ma: 'Rog', Me: 'Labh', Ju: 'Shubh', Ve: 'Chal', Sa: 'Kaal',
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

export function mockDayPanchanga(date: string, place: ChartInput['place'], tzOffsetMin: number, s: CalcSettings): DayPanchanga {
  const [Y, M, D] = date.split('-').map(Number) as [number, number, number]
  const midnightUt = Date.UTC(Y, M - 1, D) / 86400000 + 2440587.5 - tzOffsetMin / 1440
  const st = mockSunTimes(midnightUt, place.lat, place.lon)
  const nx = mockSunTimes(midnightUt + 1, place.lat, place.lon)
  const warnings: ChartWarning[] = [{ code: 'UNVERIFIED_RULE', severity: 'info', message: 'Mock pañcāṅga (renderer preview data, not engine output).', source: 'renderer mock' }]
  if (st.rise === null || st.set === null || nx.rise === null) {
    return {
      date, place, civilOffset: { minutes: tzOffsetMin, birthplaceLmt: false }, sunriseDefinition: s.core.sunrise.definition, ayanamsaMode: s.core.ayanamsa.mode,
      sun: { sunrise: null, sunset: null, nextSunrise: null, definition: s.core.sunrise.definition },
      moonSignAtSunrise: null, sunSignAtSunrise: null, vara: null, tithi: [], udayaTithi: null, tithiVriddhi: false, nakshatra: [], udayaNakshatra: null,
      nakshatraVriddhi: false, yoga: [], udayaYoga: null, karana: [], moonRashi: [], sunRashi: { index: 0, sankrantiToday: null }, masa: null, paksha: null,
      year: null, ayana: null, ritu: null, rahuKalam: null, yamaganda: null, gulikaKalam: null, abhijit: null, muhurtas: null, horas: [], choghadiya: null,
      flags: { nearBoundary: [], polarUndefined: true },
      warnings: [...warnings, { code: 'SUNRISE_POLAR', severity: 'warning', message: 'No sunrise or sunset on this date at this latitude; sunrise-based values are undefined.', source: 'astro-core §6.2' }],
    }
  }
  const sr0 = st.rise
  const ss0 = st.set
  const sr1 = nx.rise
  const vara = Math.floor(sr0 + tzOffsetMin / 1440 + 1.5) % 7
  const day = ss0 - sr0
  const night = sr1 - ss0
  const elong = (jd: number): number => norm(siderealLon('Mo', jd) - siderealLon('Su', jd))
  const tithi = spansBetween(12, elong, TITHI_RATE, sr0, sr1, 30).map((x) => ({
    ...x, pastNextSunrise: x.end >= sr1, kshaya: x.start > sr0 && x.end <= sr1, paksha: (x.index < 15 ? 'shukla' : 'krishna') as 'shukla' | 'krishna', numberInPaksha: (x.index % 15) + 1,
  }))
  const nakshatra = spansBetween(360 / 27, (jd) => siderealLon('Mo', jd), MOON_RATE, sr0, sr1, 27).map((x) => ({
    ...x, pastNextSunrise: x.end >= sr1, kshaya: x.start > sr0 && x.end <= sr1, lord: nakshatraLord(x.index),
    padaEnds: [1, 2, 3, 4].map((q) => x.start + ((x.end - x.start) * q) / 4),
  }))
  const yoga = spansBetween(360 / 27, (jd) => norm(siderealLon('Mo', jd) + siderealLon('Su', jd)), YOGA_RATE, sr0, sr1, 27).map((x) => ({ ...x, pastNextSunrise: x.end >= sr1, kshaya: x.start > sr0 && x.end <= sr1 }))
  const karana = spansBetween(6, elong, TITHI_RATE, sr0, sr1, 60).map((x) => ({ ...x, name: mockKaranaName(x.index), pastNextSunrise: x.end >= sr1, kshaya: x.start > sr0 && x.end <= sr1 }))
  const part = (p: number): { start: number; end: number } => ({ start: sr0 + ((p - 1) * day) / 8, end: sr0 + (p * day) / 8 })
  const kal = KALAM[vara] as number[]
  const k0 = CHALDEAN.indexOf(WEEKDAY_LORD[vara] as SevenPlanetId)
  const horas: HoraSpan[] = Array.from({ length: 24 }, (_, i) => ({
    lord: CHALDEAN[(k0 + i) % 7] as SevenPlanetId,
    start: i < 12 ? sr0 + (i * day) / 12 : ss0 + ((i - 12) * night) / 12,
    end: i < 12 ? sr0 + ((i + 1) * day) / 12 : ss0 + ((i - 11) * night) / 12,
  }))
  const moonAt = siderealLon('Mo', sr0)
  const sunAt = siderealLon('Su', sr0)
  const masaName = (signOf(sunAt) + 1) % 12
  const tithiAt = (tithi[0]?.index ?? 0) + 1
  const civilYear = Y
  return {
    date, place, civilOffset: { minutes: tzOffsetMin, birthplaceLmt: false }, sunriseDefinition: s.core.sunrise.definition, ayanamsaMode: s.core.ayanamsa.mode,
    sun: { sunrise: sr0, sunset: ss0, nextSunrise: sr1, definition: s.core.sunrise.definition },
    moonSignAtSunrise: signOf(moonAt), sunSignAtSunrise: signOf(sunAt),
    vara: { index: vara, lord: WEEKDAY_LORD[vara] as SevenPlanetId },
    tithi, udayaTithi: tithi[0]?.index ?? null, tithiVriddhi: false,
    nakshatra, udayaNakshatra: nakshatra[0]?.index ?? null, nakshatraVriddhi: false,
    yoga, udayaYoga: yoga[0]?.index ?? null, karana,
    moonRashi: [{ index: signOf(moonAt), end: sr0 + ((30 - (moonAt % 30)) / MOON_RATE) }],
    sunRashi: { index: signOf(sunAt), sankrantiToday: null },
    masa: { amanta: { name: masaName, adhika: false }, purnimanta: { name: tithiAt > 15 ? (masaName + 1) % 12 : masaName, adhika: false } },
    paksha: tithiAt <= 15 ? 'shukla' : 'krishna',
    year: { shaka: civilYear - 78, vsChaitradi: civilYear + 57, vsKartikadi: civilYear + 56, kali: civilYear + 3101, samvatsaraSouth: (civilYear - 78 + 11) % 60, samvatsaraNorth: (civilYear + 9) % 60, samvatsaraKartikadi: (civilYear + 56 + 8) % 60, jovianRunning: (civilYear + 9) % 60 },
    ayana: sunAt >= 270 || sunAt < 90 ? 'uttarayana' : 'dakshinayana',
    ritu: (['Vasanta', 'Grishma', 'Varsha', 'Sharad', 'Hemanta', 'Shishira'] as const)[Math.floor(masaName / 2)] ?? 'Vasanta',
    rahuKalam: part(kal[0] as number), yamaganda: part(kal[1] as number), gulikaKalam: part(kal[2] as number),
    abhijit: vara === 3 && s.panchanga.abhijit.wednesday === 'none' ? null : { start: sr0 + (7 * day) / 15, end: sr0 + (8 * day) / 15 },
    muhurtas: {
      day: Array.from({ length: 15 }, (_, i) => ({ start: sr0 + (i * day) / 15, end: sr0 + ((i + 1) * day) / 15 })),
      night: Array.from({ length: 15 }, (_, i) => ({ start: ss0 + (i * night) / 15, end: ss0 + ((i + 1) * night) / 15 })),
    },
    horas,
    choghadiya: s.panchanga.choghadiya.enabled
      ? {
          day: Array.from({ length: 8 }, (_, j) => { const lord = WEEKDAY_LORD[(vara + 5 * j) % 7] as SevenPlanetId; return { lord, name: CHOG[lord], start: sr0 + (j * day) / 8, end: sr0 + ((j + 1) * day) / 8 } }),
          night: Array.from({ length: 8 }, (_, j) => { const lord = WEEKDAY_LORD[(vara + 4 + 4 * j) % 7] as SevenPlanetId; return { lord, name: CHOG[lord], start: ss0 + (j * night) / 8, end: ss0 + ((j + 1) * night) / 8 } }),
        }
      : null,
    flags: { nearBoundary: [], polarUndefined: false },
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

function ashtakavarga(signs: Record<AvContributor, number>, s: CalcSettings): AshtakavargaResult {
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
  const trikona = {} as AshtakavargaResult['trikona']
  for (const p of SEVEN_PLANET_IDS) {
    const row = [...bav[p]]
    for (let g = 0; g < 4; g++) {
      const idx = [g, g + 4, g + 8]
      const m = Math.min(...idx.map((i) => row[i] ?? 0))
      for (const i of idx) row[i] = (row[i] ?? 0) - m
    }
    trikona[p] = row
  }
  const ekadhipatya = {} as AshtakavargaResult['ekadhipatya']
  for (const p of SEVEN_PLANET_IDS) ekadhipatya[p] = [...trikona[p]]
  const RASI_M = [7, 10, 8, 4, 10, s.strength.ashtakavarga.rasiMultiplier.virgo, 7, 8, 9, s.strength.ashtakavarga.rasiMultiplier.capricorn, 11, 12]
  const GRAHA_M: Record<SevenPlanetId, number> = { Su: 5, Mo: 5, Ma: 8, Me: 5, Ju: 10, Ve: 7, Sa: 5 }
  const pinda = {} as AshtakavargaResult['pinda']
  for (const p of SEVEN_PLANET_IDS) {
    const row = ekadhipatya[p]
    const rasi = row.reduce((a, v, i) => a + v * (RASI_M[i] ?? 0), 0)
    const graha = SEVEN_PLANET_IDS.reduce((a, q) => a + (row[signs[q]] ?? 0) * GRAHA_M[q], 0)
    pinda[p] = { rasi, graha, shodhya: rasi + graha }
  }
  return { bav, sav, prastara, trikona, ekadhipatya, pinda, invariantsOk: true, expectedTotals: { bav: { Su: 48, Mo: 49, Ma: 39, Me: 54, Ju: 56, Ve: 52, Sa: 39 }, sav: 337 } }
}

// ---------------------------------------------------------------------------------------------------
// Chart builder
// ---------------------------------------------------------------------------------------------------

export interface MockTimeInfo {
  jdUt: number
  offsetMinutes: number
  resolution: TimeResolution & { status: 'ok'; jdUt: number; jdTt: number }
}

const TARA: TaraName[] = ['Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyari', 'Sadhana', 'Naidhana', 'Mitra', 'ParamaMitra']
const REQUIRED: Record<SevenPlanetId, number> = { Su: 390, Mo: 360, Ma: 300, Me: 420, Ju: 390, Ve: 330, Sa: 300 }
const NAISARGIKA: Record<SevenPlanetId, number> = { Su: 60, Mo: 51.43, Ve: 42.86, Ju: 34.29, Me: 25.71, Ma: 17.14, Sa: 8.57 }
const DIG_POINT: Record<SevenPlanetId, number> = { Su: 10, Ma: 10, Ju: 1, Me: 1, Mo: 4, Ve: 4, Sa: 7 }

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
      id: p, lon: l, sign: signOf(l), degInSign: l - 30 * signOf(l), nakshatra: nak(l), lat: 0, distanceAu: 1, speedLon: speed, speedLat: 0,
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
  for (const p of PLANET_IDS) {
    const dist = Math.abs(norm(bodies[p].lon - bodies.Su.lon + 180) - 180)
    const orbs = settings.core.combustion.orbs as Record<string, { direct: number; retrograde: number }>
    const o = p === 'Sa' ? settings.core.combustion.saturnOrb : orbs[p] ? (bodies[p].retrograde && settings.core.combustion.useRetrogradeOrbs ? orbs[p].retrograde : orbs[p].direct) : null
    combustion[p] = { combust: o !== null && dist < o, distanceDeg: dist, orbDeg: o, measure: 'longitude', fellBackToLongitude: false }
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

  const avSigns: Record<AvContributor, number> = { As: lagnaSign, Su: bodies.Su.sign, Mo: bodies.Mo.sign, Ma: bodies.Ma.sign, Me: bodies.Me.sign, Ju: bodies.Ju.sign, Ve: bodies.Ve.sign, Sa: bodies.Sa.sign }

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
    dignity: { dignity, relationships: { natural: naturalRel, temporal, compound }, grahaAspects, rasiAspects, combustion, yuddha: [] },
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
    ashtakavarga: ashtakavarga(avSigns, settings),
    strength: { shadbala, bhavaBala, context: { abdaLord: 'Ju', masaLord: 'Ve', varaLord: sunrise.vara?.lord ?? null, horaLord: 'Me', birthTimeClass: sunrise.dayNight } },
    warnings,
  }
}
