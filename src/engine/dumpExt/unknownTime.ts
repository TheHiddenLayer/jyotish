/**
 * Cross-check extension "unknown-ext" (docs/ARCHITECTURE.md "Extension registry"; docs/spec/unknown-time.md UT-12).
 * W1 owner E15; the oracle side is oracle/py/unknown_time.py `unknown_ext`.
 *
 * Computed for every case: the case is an instant with a fixed offset o, so its civil date D (the wall date at o) is
 * treated as the date of an unknown-time birth, with the 1-day window [U0, U1) of that clock. The case's `timeKnown`
 * field is not read. The Moon is the case chart's (its settings, geocentric unless `calc` turns topocentric on).
 */
import type { JdUt, PlanetId, UnknownTimeAnchor, UnknownTimeFallback } from '@shared/types'
import { PLANET_IDS } from '@shared/types'
import { formatCivilDate } from '../time/civil'
import { ayanamsaRangeOf, caseUnknownFacts, caseWindow, vargaDegArcsOf } from '../unknownTime'
import { chartedVargaKeys } from '../vargas'
import type { DumpExtContext } from './context'

export interface DumpUnknownAlternative<T = number> {
  value: T
  start_jd: JdUt
  end_jd: JdUt
}

export interface DumpUnknownCandidate {
  system: 'vimshottari' | 'yogini' | 'ashtottari'
  seed_lord: string
  years: number
  nakshatras: number[]
  start_jd: JdUt
  end_jd: JdUt
  md1_end_earliest_jd: JdUt | null
  md1_end_latest_jd: JdUt | null
  /** UT-6.5 `sensitivityRange` (C145); compared within 1e-6 d per minute. */
  sensitivity_range: { lo: number; hi: number } | null
}

/** Output shape of "unknown-ext" (UT-12), in this key order. */
export interface DumpUnknownExt {
  date: string
  window_start_jd: JdUt
  window_end_jd: JdUt
  anchor: UnknownTimeAnchor
  anchor_used: UnknownTimeAnchor
  fallback: UnknownTimeFallback | null
  working_jd: JdUt
  moon_signs: DumpUnknownAlternative[]
  moon_nakshatras: DumpUnknownAlternative[]
  dasha_candidates: DumpUnknownCandidate[]
  unavailable: { system: 'vimshottari' | 'chara'; reason: 'lagnaSeed' }[]
  indeterminate_conditional: string[]
  /** UT-8 `latLo`, `latHi` of each graha over the window (UT-7.1(a) samples and turns); compared within 1e-6°. */
  lat_range: Record<PlanetId, { lat_lo: number; lat_hi: number }>
  /** UT-8 `vargaDegArcs` for the K of the core dump's `vargas` section, every graha; compared within 1e-6. */
  varga_deg_arcs: Record<string, Record<PlanetId, { lo: number; hi: number }>>
  /** UT-5 `moonPadas` (pāda index 0..107). */
  moon_padas: DumpUnknownAlternative[]
  /** UT-5.1 `varas` on the case's clock (weekday index, or null in no Vedic day). */
  varas: DumpUnknownAlternative<number | null>[]
  /** UT-8.1 `ayanamsaRange` over the case window, degrees (C149); compared within 1e-6°. */
  ayanamsa_range: { lo: number; hi: number }
}

/**
 * The vargas of the core dump's `vargas` section (= dump.ts DUMP_VARGAS: vargas §2 Shodashavarga + §4 D5, D6, D8, D11;
 * not imported, because dump.ts imports this module; test/unknown-time checks that the two sets are equal).
 */
export const CORE_DUMP_VARGAS: ReadonlySet<string> = new Set([
  'D1', 'D2', 'D3', 'D4', 'D7', 'D9', 'D10', 'D12', 'D16', 'D20', 'D24', 'D27', 'D30', 'D40', 'D45', 'D60', 'D5', 'D6', 'D8', 'D11',
])

const GRAHA = '(Su|Mo|Ma|Me|Ju|Ve|Sa|Ra|Ke)'
const BODY_KEY = new RegExp(`^bodies\\.${GRAHA}\\.(sign|nakshatra|pada|motion)$`)
const VARGA_KEY = new RegExp(`^vargas\\.(D\\d+)\\.${GRAHA}(\\.sign|\\.signLord|\\.dignity|\\.sameAsD1)?$|^vargas\\.(D\\d+)\\.(Gk|Md|Kl|Mr|Ap|Yg)\\.(sign|sameAsD1)$`)
const OTHER_KEY = new RegExp(
  `^(tara|avasthas\\.baladi|avasthas\\.jagradadi|avasthas\\.deeptadi|dignity\\.combustion|dignity\\.yuddha|points\\.pushkara)\\.${GRAHA}$|^natures\\.(Mo|Me)$|^dignity\\.combustion\\.${GRAHA}\\.orb$|^dignity\\.${GRAHA}\\.exalted$|^upagrahas\\.(dhuma|vyatipata|parivesha|indrachapa|upaketu)(\\.sign)?$|^upagrahas\\.(gulika|mandi|kaala|mrityu|ardhaprahara|yamaghantaka)$`,
)
/**
 * The strength keys (the UT-7.2 strength keys paragraph), each graha's and each row's, and the context's Ahargaṇa and
 * the Moon's own Pakṣa value (since the Wave 2A residue).
 */
const STRENGTH_KEY = /^strength\.((shadbala\.\w+(\.D\d+)?|ishtaKashta)(\.(Su|Mo|Ma|Me|Ju|Ve|Sa))?|ahargana|moonPakshaBenefic)$/
/**
 * The state-walk keys (UT-7.1(d), since the Wave 2A residue): kārakas, argalā, the Aṣṭakavarga's values and the dṛṣṭi on
 * each point; the ārūḍhas and the sign occupants of a core-dump varga (STATE_VARGA_KEY).
 */
const STATE_KEY = new RegExp(
  `^karakas\\.(AK|AmK|BK|MK|PiK|PK|GK|DK|MK/PK|karakamsha|${GRAHA}\\.advancement)$|^argala\\.(\\d+|AL)(\\.\\d+/\\d+)?$|^ashtakavarga\\.((bav|trikona|ekadhipatya)\\.\\w\\w\\.(\\d+|total)|sav\\.\\d+|prastara\\.\\w\\w(\\.\\w\\w\\.\\d+)?|pinda\\.\\w\\w\\.(rasi|graha|shodhya))$|^dignity\\.aspects\\.(${GRAHA}|As)\\.(full|partial)$`,
)
const STATE_VARGA_KEY = /^(?:arudhas\.(D\d+)\.(?:A\d+(?:\.lord)?|UL|colord\.(?:scorpio|aquarius))|vargas\.(D\d+)\.occupants\.\d+)$/
const PANCHANGA_KEYS: ReadonlySet<string> = new Set(
  ['tithi', 'karana', 'yoga', 'nakshatra', 'moonSign', 'sunSign', 'paksha', 'vara', 'sun', 'dayNight'].map((k) => `panchanga.${k}`),
)

/** UT-12 `indeterminate_conditional` families. */
function inDumpFamilies(key: string): boolean {
  if (BODY_KEY.test(key) || OTHER_KEY.test(key) || STRENGTH_KEY.test(key) || STATE_KEY.test(key) || PANCHANGA_KEYS.has(key)) return true
  const m = VARGA_KEY.exec(key)
  if (m !== null) return CORE_DUMP_VARGAS.has((m[1] ?? m[4]) as string)
  const v = STATE_VARGA_KEY.exec(key)
  return v !== null && CORE_DUMP_VARGAS.has((v[1] ?? v[2]) as string)
}

function caseNumber(c: Readonly<Record<string, unknown>>, key: string): number {
  const v = c[key]
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`unknown-ext: case field ${key} is not a finite number`)
  return v
}

export function unknownExtDump(ctx: DumpExtContext): DumpUnknownExt | null {
  const c = ctx.case
  if (c === null) return null
  const kase = {
    jd_ut: caseNumber(c, 'jd_ut'),
    lat: caseNumber(c, 'lat'),
    lon: caseNumber(c, 'lon'),
    alt: caseNumber(c, 'alt'),
    tz_offset_hours: caseNumber(c, 'tz_offset_hours'),
  }
  const settings = ctx.chart.settings
  const w = caseWindow(kase, settings)
  const { facts, moonPadas, varas, candidates, unavailable, conditional } = caseUnknownFacts(w, ctx.chart, kase.tz_offset_hours * 60)
  const alt = <T>(a: { value: T; start: JdUt; end: JdUt }): DumpUnknownAlternative<T> => ({ value: a.value, start_jd: a.start, end_jd: a.end })
  const latRange = {} as DumpUnknownExt['lat_range']
  for (const p of PLANET_IDS) latRange[p] = { lat_lo: facts.latRange[p][0], lat_hi: facts.latRange[p][1] }
  const vargaDegArcs: DumpUnknownExt['varga_deg_arcs'] = {}
  for (const [K, r] of Object.entries(vargaDegArcsOf(facts, chartedVargaKeys(settings.vargas).filter((K) => CORE_DUMP_VARGAS.has(K))))) {
    if (r !== undefined) vargaDegArcs[K] = r
  }
  return {
    date: formatCivilDate(w.date),
    window_start_jd: w.U0,
    window_end_jd: w.U1,
    anchor: w.anchor,
    anchor_used: w.anchorUsed,
    fallback: w.fallback,
    working_jd: w.working,
    moon_signs: facts.moonSigns.map(alt),
    moon_nakshatras: facts.moonNakshatras.map(alt),
    dasha_candidates: candidates.map((d) => ({
      system: d.system,
      seed_lord: d.seedLord,
      years: d.years,
      nakshatras: [...d.nakshatras],
      start_jd: d.utWindow.start,
      end_jd: d.utWindow.end,
      md1_end_earliest_jd: d.md1EndEarliest,
      md1_end_latest_jd: d.md1EndLatest,
      sensitivity_range: d.sensitivityRange === null ? null : { lo: d.sensitivityRange.lo, hi: d.sensitivityRange.hi },
    })),
    unavailable: unavailable.map((u) => ({ system: u.system, reason: u.reason })),
    indeterminate_conditional: conditional.filter(inDumpFamilies).sort(),
    lat_range: latRange,
    varga_deg_arcs: vargaDegArcs,
    moon_padas: moonPadas.map(alt),
    varas: varas.map(alt),
    ayanamsa_range: ayanamsaRangeOf(settings, w.U0, w.U1),
  }
}
