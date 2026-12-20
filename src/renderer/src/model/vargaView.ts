/**
 * The Vargas view's rows (DESIGN §5 Vargas, reference 08), as plain data a test can read.
 *
 * Every value is the engine's (D24): signs from `chart.vargas.charts[k].positions`, dignity flags from
 * `VargaPosition.dignity`, Viṃśopaka scores and grades from `chart.vargas.vimshopaka`, amśa groups from
 * `chart.vargas.amsaGroups`, the Ṣaṣṭyaṃśa from `chart.vargas.shashtiamsa` and the D60 part from the D60 chart. The
 * only operations here are equality of two engine signs ("same sign as D1", where the engine's `vargas.vargottama`
 * does not already give it), counting those, truncating a number for display, looking up words, looking a key up in
 * `chart.indeterminate` (an unknown birth time, unknown-time UT-7), and looking up the engine's day range of a
 * Viṃśopaka record (`unknownTime.vimshopakaDayRange`, VA2) and comparing it with the record it ranges over.
 */
import { SIGN_LORD } from '@shared/constants'
import type { CalcSettings, ChartResult, DisplaySettings, PlanetId, PointId, VargaKey, VimshopakaDayRange, VimshopakaScheme } from '@shared/types'
import { PLANET_IDS, SHODASHAVARGA_KEYS } from '@shared/types'
import { SHASHTIAMSA_SPELLED } from '../components/planetFacts'
import { markParts, TILE_DOUBLE_MAX, TILE_EDGE, type MarkPart, type SizeClass } from './chartScene'
import { sortInCell, type ChartToken, type ChartTokenSet } from './labels'
import { pointEnglish } from './names'
import { amsaGroupName, deityName, gradeName, SAPTAVARGA_WEIGHTS_NAMES } from './vargaNames'

/** The rows of the Same-sign card and the Matrix: the Lagna, then the nine grahas. */
export const VARGA_ROWS: readonly PointId[] = ['As', ...PLANET_IDS]

/** The sixteen vargas the Same-sign card and the Matrix compare (BPHS ch. 6). */
export const SAME_SIGN_VARGAS: readonly VargaKey[] = SHODASHAVARGA_KEYS

/**
 * A row's name in the Vargas view's sentences and screen-reader texts (the Same-sign rows, the Viṃśopaka rows, the
 * Matrix row names and cell names): the Lagna, or the graha's English name, which for Rāhu and Ketu is their IAST
 * (model/names `pointEnglish`, ruling 14).
 */
export function pointWord(p: PointId): string {
  return p === 'As' ? 'Lagna' : pointEnglish(p)
}

/**
 * Truncate toward zero to `dec` decimals, never rounding up: the prototype's `truncFixed` (docs/plan/design/prototype/
 * js/core.js), ported with its 1e-9 allowance. A score such as 7.75 that the engine's sum leaves at 7.749999999999998,
 * or 9.2 (whose nearest double is 9.1999…), shows as 7.75 and 9.20; shared `formatTruncated` floors the product with
 * no allowance and would show 7.74 and 9.19 (request to its owner, E14).
 */
export function truncFixed(x: number, dec: number): string {
  if (!Number.isFinite(x)) return String(x)
  const sc = 10 ** dec
  const a = Math.abs(x)
  let n = Math.floor(a * sc + 1e-9)
  if (n / sc > a + 1e-12) n -= 1
  const i = Math.floor(n / sc)
  const f = n - i * sc
  return `${x < 0 && n > 0 ? '-' : ''}${i}${dec ? `.${String(f).padStart(dec, '0')}` : ''}`
}

/**
 * The facts an unknown birth time leaves open (`chart.indeterminate`, unknown-time UT-7): empty for a chart whose time
 * is known. A lookup only; the keys are the engine's.
 */
export interface Varies {
  /** The chart's time is unknown (the engine listed indeterminate facts). */
  any: boolean
  has: (key: string) => boolean
  /**
   * The engine lists a varga sign apart from its part (`vargas.<K>.<P>.sign`, unknown-time UT-7.2). An engine that does
   * not yet (U8a f2 request to ENGINE) leaves `signVaries` on the sign-and-part key: a "may vary", never a missed one.
   */
  signKeyed: boolean
  /**
   * The engine lists the Ṣaṣṭyaṃśa's nature apart from its number and name (`vargas.shashtiamsa.<P>.nature`, requested
   * of ENGINE in the Wave 2A residue: U8a, ruling W14). Its Lagna key is listed on every unknown-time chart (the Lagna
   * crosses every part, benefic and malefic, within the day), so an engine that lists the family lists at least one.
   * An engine that does not leaves the Nature column on the Ṣaṣṭyaṃśa's own key (`shashtiamsaRows` `natureVaries`).
   */
  natureKeyed: boolean
}

/** A sign-only varga key (`vargas.<K>.<P>.sign`). */
const VARGA_SIGN_KEY = /^vargas\.D\d+\.[A-Za-z]+\.sign$/
/** A Ṣaṣṭyaṃśa nature key (`vargas.shashtiamsa.<P>.nature`). */
const NATURE_KEY = /^vargas\.shashtiamsa\.[A-Za-z]+\.nature$/

export function variesOf(chart: ChartResult): Varies {
  const keys = new Set(chart.indeterminate ?? [])
  const list = [...keys]
  return { any: chart.indeterminate !== undefined, has: (k) => keys.has(k), signKeyed: list.some((k) => VARGA_SIGN_KEY.test(k)), natureKeyed: list.some((k) => NATURE_KEY.test(k)) }
}

/** A Viṃśopaka fact of one graha in one scheme: its score, the grade named for the score, or its amśa group. */
export type VimshopakaFact = 'score' | 'grade' | 'group'

/**
 * Whether one graha's Viṃśopaka fact changes with an unknown birth time: the engine's own per-graha key for it
 * (unknown-time UT-7.2, the Viṃśopaka walk): `vargas.vimshopaka.<scheme>.<P>` (the score),
 * `vargas.vimshopaka.<scheme>.<P>.grade` (the grade) or `vargas.amsaGroups.<scheme>.<P>` (the amśa group). A lookup
 * only (D24). The engine walks the scores, grades and groups themselves wherever it sets the coarse key
 * (`vargas.vimshopaka`, `vargas.amsaGroups`), and lists a per-graha key exactly when the value takes more than one
 * value over the window; under the ārūḍha good-varga rule it lists every group. So the coarse key alone (a varga sign
 * or dignity under the record moves) marks no value: the records' breakdowns, not the values shown here.
 *
 * Updated (Wave 2A, U8a f2 after the engine's per-graha keys landed): this read the coarse key's parts per graha and,
 * where the engine listed no per-graha key, marked values that the day never moves (QA f4: 16 of the e2e chart's 84
 * scores, grades and groups), worded "may change". Every mark is now the engine's, and says the value changes.
 */
export function vimshopakaVaries(fact: VimshopakaFact, scheme: VimshopakaScheme, p: PlanetId, vr: Varies): boolean {
  const base = fact === 'group' ? 'vargas.amsaGroups' : 'vargas.vimshopaka'
  return vr.has(`${base}.${scheme}.${p}${fact === 'grade' ? '.grade' : ''}`)
}

/**
 * The point's sign in the varga changes with the birth time: the engine's sign-only key `vargas.<K>.<P>.sign`
 * (unknown-time UT-7.2), D1's `vargas.D1.<P>` (a walk over the signs already). Not `vargas.<K>.<P>`, the sign AND the
 * part, which a graha moving into a part of the same varga sign also raises: Saturn on the e2e day, Chennai 15 Mar 1980,
 * crosses from Virgo 0°01′ into Leo and keeps Cancer in D2 (Leo's second half and Virgo's first are both the Moon's
 * horā) and in D24, yet `vargas.D2.Sa` and `vargas.D24.Sa` are open (QA, Wave 2A close: every surface that states the
 * sign alone marked it "varies"). The part's own surfaces read `partVaries`. From an engine that lists no sign-only key
 * (`signKeyed` false), the sign-and-part key stands in: it is open whenever the sign is, so nothing that varies is shown
 * fixed.
 */
export function signVaries(v: Varies, k: VargaKey, p: PointId): boolean {
  if (k === 'D1') return v.has(`vargas.D1.${p}`)
  return v.signKeyed ? v.has(`vargas.${k}.${p}.sign`) : v.has(`vargas.${k}.${p}`)
}

/** The point's part in the varga (or its sign) changes with the birth time: the sign-and-part key `vargas.<K>.<P>`. */
export function partVaries(v: Varies, k: VargaKey, p: PointId): boolean {
  return v.has(`vargas.${k}.${p}`)
}

/**
 * The point's deity (and lord) in the varga changes with an unknown birth time (the enlarged varga's Deity column). The
 * nine grahas have the engine's per-part key `vargas.<K>.<P>.amsa` (the deity and lord walked over K's parts). The
 * Lagna has none: it is a Lagna point, whose one key `vargas.<K>.As` covers its whole varga position (sign, part,
 * `vargaDeg`, deity and lord, dignity; unknown-time UT-7.2, first table). The Lagna crosses every part of every varga
 * within the day, so that key is always listed, and its D3 deity (Nārada, Agastya, Durvāsā) was left plain while its
 * Rāśi beside it was marked (Wave 2A residue, QA).
 */
export function amsaVaries(v: Varies, k: VargaKey, p: PointId): boolean {
  return p === 'As' ? v.has(`vargas.${k}.As`) : v.has(`vargas.${k}.${p}.amsa`)
}

/**
 * The lord of a graha's varga sign changes with an unknown birth time (the Viṃśopaka contributions' Lord column): the
 * engine's `vargas.<K>.<P>.signLord` (unknown-time UT-7.2), listed only where the day gives the sign more than one lord,
 * so a graha whose day's signs share a lord (Capricorn and Aquarius, Saturn's) has its sign marked and its lord plain
 * (W8; IN-strata §4, The host surfaces).
 */
export function signLordVaries(v: Varies, k: VargaKey, p: PlanetId): boolean {
  return v.has(`vargas.${k}.${p}.signLord`)
}

/** The engine's sign (0..11) of a point in a varga, or null when that varga was not charted. */
export function vargaSign(chart: ChartResult, v: VargaKey, p: PointId): number | null {
  const s = chart.vargas.charts[v]?.positions[p]?.sign
  return s === undefined ? null : s
}

export interface SameSignRow {
  point: PointId
  /**
   * Per varga of the sixteen, in order: does the point keep its D1 sign? The engine's own comparison
   * (`chart.vargas.vargottama[K][P]`) where it made one, else the two engine signs compared (false where the varga is
   * absent).
   */
  same: readonly boolean[]
  /**
   * Per varga of the sixteen: the engine says the comparison changes with an unknown birth time (`sameSignVaries`: its
   * key `vargas.<K>.<P>.sameAsD1`, judged over the birth day for every varga charted). A varga sign that moves does not
   * make the comparison move: it can stay different, or stay the same, all day.
   */
  varies: readonly boolean[]
  /** How many of the sixteen keep the D1 sign (D1 itself counts). */
  count: number
  /** The count may change with the birth time (some comparison varies). */
  countVaries: boolean
}

/** The engine's comparison of a point's varga sign with its D1 sign, where the engine made one (vargas §6). */
export function engineSameSign(chart: ChartResult, v: VargaKey, p: PointId): boolean | undefined {
  return chart.vargas.vargottama[v]?.[p]
}

/**
 * The comparison of `p` in `v` with its D1 sign changes with an unknown birth time, as the engine says: its key
 * `vargas.<K>.<P>.sameAsD1`, which the engine lists for every varga it charts, whatever `vargas.vargottama.charts`
 * holds (unknown-time UT-7.2; the Lagna's always), or the vargottama row's own key `vargas.vargottama.<K>.<P>` (the
 * same walk, for the vargas the engine compares). Never for D1, which is not compared with itself.
 *
 * Updated (Wave 2A residue, QA, ruling W14): this read the vargottama key alone, which the engine lists only for the
 * vargas it compares (D9 by default), so the Same-sign card and the enlarged tables of the other vargas left open
 * comparisons plain (the D3 Lagna's and Moon's checks, Venus's D45 count on 1980-03-15).
 */
export function sameSignVaries(vr: Varies, v: VargaKey, p: PointId): boolean {
  return v !== 'D1' && (vr.has(`vargas.${v}.${p}.sameAsD1`) || vr.has(`vargas.vargottama.${v}.${p}`))
}

/** "Same sign as D1": one row per point, a dot per varga of the sixteen. */
export function sameSignRows(chart: ChartResult): SameSignRow[] {
  const vr = variesOf(chart)
  return VARGA_ROWS.map((point) => {
    const d1 = vargaSign(chart, 'D1', point)
    const same = SAME_SIGN_VARGAS.map((v) => engineSameSign(chart, v, point) ?? (d1 !== null && vargaSign(chart, v, point) === d1))
    const varies = SAME_SIGN_VARGAS.map((v) => sameSignVaries(vr, v, point))
    return {
      point,
      same,
      varies,
      count: same.filter(Boolean).length,
      countVaries: varies.some(Boolean),
    }
  })
}

export type DignityArrow = 'up' | 'down' | null

/** The exalted / debilitated arrow of a graha in a varga, as the charts draw it (display markers settings honoured). */
export function vargaArrow(chart: ChartResult, v: VargaKey, p: PointId, d: Pick<DisplaySettings, 'markers'>): DignityArrow {
  if (p === 'As' || !d.markers.exaltDebil || ((p === 'Ra' || p === 'Ke') && !d.markers.nodesDignity)) return null
  if (v === 'D1') {
    const dig = chart.dignity.dignity[p]
    return dig === 'exalted' ? 'up' : dig === 'debilitated' ? 'down' : null
  }
  const vd = chart.vargas.charts[v]?.positions[p]?.dignity
  if (!vd) return null
  return vd.inExaltSign ? 'up' : vd.inDebilSign ? 'down' : null
}

/**
 * The exalted / debilitated arrow of `p` in `v` may change with an unknown birth time while its sign does not.
 *
 * What the cell shows decides it, not the whole dignity: the matrix draws only the sign and this arrow. A varga's arrow
 * is its sign's (`inExaltSign`, `inDebilSign`), so it moves only with the sign, and the sign's own key already marks
 * the cell. The D1 arrow is the D1 dignity label (`dignity.dignity`): debilitation is the whole sign, but "exalted" can
 * end inside the exaltation sign (the D1 partition, e.g. the Moon in Taurus before and after 3°). The engine's key for
 * that label alone, `dignity.<P>.exalted` (IR-BT §6.3, unknown-time UT-7.2; SCOPE C98), says it: listed iff P is
 * exalted at some instant of the day and not at another. Arrows that are not drawn (markers off, a node's dignity
 * hidden, the Lagna) never vary. The callers ask it only of a held sign: an open sign's arrow is grey with its sign.
 *
 * Updated (S9 close-out, SCOPE C98): this read `vargas.D1.<P>.dignity` while P stood in its exaltation sign, a key that
 * also lists a change between two labels short of exaltation (16 September 1987, Chennai: Mercury in Virgo past its
 * exaltation degrees all day, mūlatrikoṇa then own, was said to vary).
 */
export function arrowVaries(vr: Varies, v: VargaKey, p: PointId, d: Pick<DisplaySettings, 'markers'>): boolean {
  if (v !== 'D1' || !vr.any || p === 'As' || !d.markers.exaltDebil || ((p === 'Ra' || p === 'Ke') && !d.markers.nodesDignity)) return false
  return vr.has(`dignity.${p}.exalted`)
}

/**
 * The third arrow case's words (IN-strata §3): no arrow at the working moment while the day decides one (`arrowVaries`
 * on a cell with no arrow), as the Matrix's cell and the strata's cell name and glyph line say it (W17). One constant
 * with the main chart's tokens (labels, SCOPE C127), re-exported for the Matrix and the strata.
 */
export { EXALT_OPEN_WORDS } from './labels'

/**
 * The arrow a cell draws (IN-strata §3; SCOPE C98): the working moment's (`vargaArrow`), or, where there is none and
 * the day decides one (`arrowVaries`, the engine's `dignity.<P>.exalted`), the exaltation's, drawn open with the Varies
 * mark and said in `EXALT_OPEN_WORDS`. The Matrix and the strata draw it alike.
 */
export const drawnArrow = (arrow: DignityArrow, varies: boolean): DignityArrow => arrow ?? (varies ? 'up' : null)

/**
 * What the same-sign ring states, as the tradition names it where it has a name (IN-strata §3; ruling W17, one wording
 * on the Matrix and the strata): `vargottama` on the D9, as its enlarged dialog heads the column, `same sign as D1` in
 * every other varga.
 */
export const sameWords = (varga: VargaKey): string => (varga === 'D9' ? 'vargottama' : 'same sign as D1')

/** A dotted ring's words (§3): `whether it is vargottama varies with birth time` on the D9, `… the D1 sign …` elsewhere. */
export const sameOpenWords = (varga: VargaKey): string => `whether it is ${varga === 'D9' ? 'vargottama' : 'the D1 sign'} varies with birth time`

export interface MatrixCell {
  varga: VargaKey
  /** Engine sign 0..11, or null when the varga was not charted. */
  sign: number | null
  arrow: DignityArrow
  /** The sign equals the point's D1 sign (outlined). */
  sameAsD1: boolean
  /** The cell's sign changes with an unknown birth time (`signVaries`: the engine's sign-only key). */
  signVaries: boolean
  /**
   * The outline drawn (or not) says whether the sign is the D1 sign, and the engine says that comparison changes with an
   * unknown birth time (`outlineVaries`): a fixed sign whose comparison moves (drawn whether or not the working moment's
   * sign is the D1 sign), or an open sign that is the D1 sign at the working moment (its ring is drawn).
   */
  outlineVaries: boolean
  /** The arrow alone changes, the sign fixed (`arrowVaries`: the D1 exaltation, the engine's `dignity.<P>.exalted`). */
  arrowVaries: boolean
  /**
   * Something the cell shows changes with an unknown birth time: its sign, its outline or its arrow, each marked on its
   * own. A dignity the cell does not show (the relation to the sign's lord) does not mark it: the enlarged varga's
   * Dignity column says that one.
   */
  varies: boolean
}

/**
 * Whether "the sign is the point's D1 sign" (the Matrix outline) is marked as changing with an unknown birth time: the
 * engine's comparison over the birth day (`sameSignVaries`, exact for every varga) wherever the outline states it. A
 * fixed sign states it either way (outlined or not), so its comparison is marked whenever it moves. An open sign states
 * it only where the ring is drawn, the working moment's sign being the D1 sign (`sign === d1`): that ring is a fact the
 * day can undo, so it is dotted, never the settled solid ring. An open sign that is not the D1 sign at the working moment
 * draws no ring, and its sign's own mark already says it changes. Never for D1, which is not outlined.
 *
 * Updated (Wave 2A residue, QA, ruling W14): outside the vargas the engine compared (D9 by default) the outline was open
 * whenever the D1 sign was, a "may vary" that marked Saturn's D2, D10 and D24 on 1980-03-15 (Cancer, Taurus and Cancer
 * all day, while its D1 sign is Virgo or Leo: never the D1 sign). The engine now judges the comparison for every varga.
 * Updated (Wave 2A residue round 2, QA, rulings W14 and W8): an open sign was never marked on its outline, so a solid
 * "same sign as D1" ring stood over the open signs of the Lagna's D3, D4 and D7 (Gemini) and the Moon's D3 and D30
 * (Aquarius) on that day, where the Same-sign card drew the same comparisons hollow: one fact, two answers.
 */
export function outlineVaries(vr: Varies, k: VargaKey, p: PointId, sign: number | null, d1: number | null): boolean {
  return k !== 'D1' && sameSignVaries(vr, k, p) && (!signVaries(vr, k, p) || (sign !== null && sign === d1))
}

export interface MatrixRow {
  point: PointId
  cells: MatrixCell[]
  /** Viṃśopaka score (Ṣoḍaśavarga scheme) truncated to 2 decimals, or null (the Lagna; nodes unless included). */
  vimshopaka: string | null
  /**
   * The score over the birth day (`vimshopakaDay`): the record's under a known time and where it holds, VA2's range
   * where the day changes it; null where there is no score or none is known (IN-strata §4, The host surfaces).
   */
  vimshopakaDay: DayRange | null
}

/** The Matrix (DESIGN §5 Vargas, M): ten rows × the sixteen vargas, then the Ṣoḍaśavarga Viṃśopaka. */
export function matrixRows(chart: ChartResult, d: Pick<DisplaySettings, 'markers'>): MatrixRow[] {
  const vr = variesOf(chart)
  return VARGA_ROWS.map((point) => {
    const d1 = vargaSign(chart, 'D1', point)
    const cells = SAME_SIGN_VARGAS.map((varga) => {
      const sign = vargaSign(chart, varga, point)
      const open = signVaries(vr, varga, point)
      const outline = outlineVaries(vr, varga, point, sign, d1)
      const arrow = !open && arrowVaries(vr, varga, point, d)
      return {
        varga,
        sign,
        arrow: vargaArrow(chart, varga, point, d),
        sameAsD1: varga !== 'D1' && sign !== null && sign === d1,
        signVaries: open,
        outlineVaries: outline,
        arrowVaries: arrow,
        varies: open || outline || arrow,
      }
    })
    const v = point === 'As' ? undefined : chart.vargas.vimshopaka.shodasavarga[point]
    return {
      point,
      cells,
      vimshopaka: v ? truncFixed(v.score, 2) : null,
      vimshopakaDay: point === 'As' ? null : (vimshopakaDay(chart, 'shodasavarga', point, vr)?.score ?? null),
    }
  })
}

/** The four Viṃśopaka schemes (vargas §7.1) and the number of vargas each weighs. */
export const VIMSHOPAKA_SCHEMES: readonly {
  id: VimshopakaScheme
  name: string
  count: number
}[] = [
  { id: 'shadvarga', name: 'Ṣaḍvarga', count: 6 },
  { id: 'saptavarga', name: 'Saptavarga', count: 7 },
  { id: 'dasavarga', name: 'Daśavarga', count: 10 },
  { id: 'shodasavarga', name: 'Ṣoḍaśavarga', count: 16 },
]

/**
 * Words for the engine's `bphs4` grade keys (vargas §7.3, BPHS 7.26–27). The `santhanam8` grades are the BPHS 7.30–32
 * names, shown in IAST (model/vargaNames); an unknown key is shown as "Not graded", never as the key. The third grade
 * (10 to 15) is "Middling", the verse's sense (R. Santhanam's "mediocre" in its older meaning, "of middle quality"):
 * today's "Mediocre" read worse than the "Some good effects" below it (final nit), so the bands lost their order.
 */
const GRADE_WORDS: Readonly<Record<string, string>> = {
  notAuspicious: 'Not auspicious',
  someGood: 'Some good effects',
  mediocre: 'Middling',
  whollyFavourable: 'Wholly favourable',
}

/** One score band of a Viṃśopaka grading: the grade key and its bounds (absent = open), each inclusive or not. */
export interface GradeBand {
  grade: string
  lo?: { at: number; incl: boolean }
  hi?: { at: number; incl: boolean }
}

/**
 * The gradings' bands in ascending order, as the engine's `vimshopakaGrade` draws them (vargas §7.3): `bphs4` <5,
 * [5,10), [10,15], >15 (the boundaries an app convention), `santhanam8` R. Santhanam's half-open bands, 20 in
 * Atipūrṇa. Text only, for the Grade column's title; test/ui/vargaNames checks every bound against the engine.
 */
export const GRADE_BANDS: Readonly<Record<CalcSettings['vargas']['vimshopaka']['grading'], readonly GradeBand[]>> = {
  bphs4: [
    { grade: 'notAuspicious', hi: { at: 5, incl: false } },
    { grade: 'someGood', lo: { at: 5, incl: true }, hi: { at: 10, incl: false } },
    { grade: 'mediocre', lo: { at: 10, incl: true }, hi: { at: 15, incl: true } },
    { grade: 'whollyFavourable', lo: { at: 15, incl: false } },
  ],
  santhanam8: [
    { grade: 'Atiheena', hi: { at: 2.5, incl: false } },
    { grade: 'Heena', lo: { at: 2.5, incl: true }, hi: { at: 5, incl: false } },
    { grade: 'Atiswalpa', lo: { at: 5, incl: true }, hi: { at: 7.5, incl: false } },
    { grade: 'Swalpa', lo: { at: 7.5, incl: true }, hi: { at: 10, incl: false } },
    { grade: 'Madhya', lo: { at: 10, incl: true }, hi: { at: 12.5, incl: false } },
    { grade: 'Atimadhya', lo: { at: 12.5, incl: true }, hi: { at: 15, incl: false } },
    { grade: 'Poorna', lo: { at: 15, incl: true }, hi: { at: 17.5, incl: false } },
    { grade: 'Atipoorna', lo: { at: 17.5, incl: true } },
  ],
}

/**
 * The Grade column's title: every grade of the chosen grading with its score band, lowest first, so the words read in
 * their order ("Middling" above "Some good effects"). Numbers are plain ASCII digits for the caller's
 * `citedNumerals` (`@shared/format`, ruling C23).
 */
export function gradeBandsTitle(grading: CalcSettings['vargas']['vimshopaka']['grading']): string {
  const head = grading === 'bphs4' ? 'Grades of BPHS 7.26–27, lowest first' : 'Grades of BPHS 7.30–32 on R. Santhanam’s bands, lowest first'
  return `${head}: ${GRADE_BANDS[grading].map((b) => `${gradeWords(b.grade)} ${bandRangeText(b)}`).join(' · ')}`
}

/** A band's score range in words, as the Grade column's title gives it: `under 5`, `5 to under 10`, `10 to 15`, `over 15`. */
export function bandRangeText(b: GradeBand): string {
  if (!b.lo) return `under ${b.hi?.at ?? ''}`
  if (!b.hi) return b.lo.incl ? `${b.lo.at} and over` : `over ${b.lo.at}`
  return `${b.lo.at} to ${b.hi.incl ? '' : 'under '}${b.hi.at}`
}

/**
 * The band of an engine grade in its grading (INSTRUMENTS T1-04, R9): its place counted lowest first (`k` of `n`,
 * "band 2 of 4") and its range in the title's words ("5 to under 10"); null for a grade the grading does not list. A
 * lookup of the engine's key in the table above, never a score compared with an edge (D24).
 */
export function gradeBand(grading: CalcSettings['vargas']['vimshopaka']['grading'], grade: string): { k: number; n: number; range: string } | null {
  const bands = GRADE_BANDS[grading]
  const i = bands.findIndex((b) => b.grade === grade)
  return i < 0 ? null : { k: i + 1, n: bands.length, range: bandRangeText(bands[i]!) }
}

/**
 * What a Viṃśopaka score, viśva or grade reads where an unknown birth time leaves it open and no day range is drawn
 * (INSTRUMENTS T1-04, R-K: never the working moment's value).
 */
export const UNDETERMINED = 'undetermined'

/** The title of an `undetermined` value (the varies mark's title says a value is shown; here none is). */
export const UNDETERMINED_TITLE = 'The birth time is unknown: this changes within the birth day, so no value is shown.'

/** What the Grade column reads for a grade it has no word for (never the engine's key). */
export const NOT_GRADED = 'Not graded'

/**
 * The Aṃśa group column when the count of good vargas makes no group: the engine names a group from two good vargas
 * up (vargas §8, `AMSA_GROUP_NAMES` leaves 0 and 1 unnamed), so "1 · no group", never "Not graded", which the Grade
 * column beside it would seem to contradict.
 */
export const NO_GROUP = 'no group'
export const NO_GROUP_TITLE = 'Fewer than two good vargas: no aṃśa group'

/** The Aṃśa group column of a graha the engine counts no group for (the nodes: the groups are for the seven grahas). */
export const NODE_NO_GROUP_TITLE = 'Aṃśa groups are counted for the seven grahas only'

/** A grade in words and its language: the `bphs4` grades are English words, the `santhanam8` ones Sanskrit names. */
export function gradeText(grade: string): { text: string; lang: 'en' | 'sa' } {
  const w = GRADE_WORDS[grade]
  if (w) return { text: w, lang: 'en' }
  const sa = gradeName(grade)
  return sa ? { text: sa, lang: 'sa' } : { text: NOT_GRADED, lang: 'en' }
}

export function gradeWords(grade: string): string {
  return gradeText(grade).text
}

export interface VimshopakaRow {
  planet: PlanetId
  score: number
  grade: string
  /** `en` for the bphs4 grade words, `sa` for the santhanam8 names. */
  gradeLang: 'en' | 'sa'
  /** Amśa group of the seven grahas: count of good vargas and its name, or null. */
  group: { count: number; name: string | null } | null
  /** The amśa group changes with an unknown birth time. */
  groupVaries: boolean
  /**
   * The score over the birth day (`vimshopakaDay`): the record's under a known time and where it holds, VA2's range
   * where the day changes it; null where none is known (IN-strata §4, The host surfaces).
   */
  day: DayRange | null
  /** Every grade the day takes, in band order (`vimshopakaDay`); the record's alone where it holds; null where none is known. */
  grades: string[] | null
}

/** One row per graha the engine scored in a scheme (nodes only under `vimshopaka.includeNodes`). */
export function vimshopakaRows(chart: ChartResult, scheme: VimshopakaScheme): VimshopakaRow[] {
  const table = chart.vargas.vimshopaka[scheme]
  const groups = chart.vargas.amsaGroups[scheme]
  const vr = variesOf(chart)
  const out: VimshopakaRow[] = []
  for (const planet of PLANET_IDS) {
    const v = table[planet]
    if (!v) continue
    const g = planet !== 'Ra' && planet !== 'Ke' ? groups[planet] : undefined
    const grade = gradeText(v.grade)
    const day = vimshopakaDay(chart, scheme, planet, vr)
    out.push({
      planet,
      score: v.score,
      grade: grade.text,
      gradeLang: grade.lang,
      group: g ? { count: g.goodCount, name: g.name === null ? null : amsaGroupName(g.name) } : null,
      groupVaries: g !== undefined && vimshopakaVaries('group', scheme, planet, vr),
      day: day?.score ?? null,
      grades: day?.grades ?? null,
    })
  }
  return out
}

/** A value over the birth day (VA2): its lowest and highest; `lo` = `hi` where it holds, and under a known time. */
export interface DayRange {
  lo: number
  hi: number
}

/**
 * Whether the engine's day range (VA2) is of the record (IN-strata §4): the record's columns in their order, each range
 * holding the record's viśva; a score range holding the record's score, a range exactly where the score's key is listed
 * (`listed`); grades holding the record's grade, several exactly where the grade's key is listed (`gradeListed`).
 */
export function dayRangeOf(record: { score: number; grade: string; contributions: readonly { varga: VargaKey; vishwa: number }[] }, r: VimshopakaDayRange, listed: boolean, gradeListed: boolean): boolean {
  const cs = r.contributions
  return (
    cs.length === record.contributions.length &&
    cs.every((x, j) => x.varga === record.contributions[j]!.varga && x.vishwa.lo <= record.contributions[j]!.vishwa && record.contributions[j]!.vishwa <= x.vishwa.hi) &&
    r.score.lo <= record.score + 1e-9 &&
    record.score <= r.score.hi + 1e-9 &&
    r.score.lo < r.score.hi === listed &&
    r.grades.includes(record.grade) &&
    r.grades.length > 1 === gradeListed
  )
}

/** A graha's Viṃśopaka over the birth day in one scheme (`vimshopakaDay`). */
export interface VimshopakaDay {
  /** The engine's day range (VA2) where it is of the record (`dayRangeOf`); undefined under a known time or with none. */
  range: VimshopakaDayRange | undefined
  /** True under a known time; under an unknown time, whether the engine gave a day range of the record. */
  dayRange: boolean
  /** The score over the day: VA2's; the record's where there is none and its key is not listed; else null. */
  score: DayRange | null
  /** The grades over the day, in band order: VA2's; the record's where there are none and its key is not listed; else null. */
  grades: string[] | null
}

/**
 * A graha's Viṃśopaka over the birth day in one scheme, by lookup (D24; IN-strata §4): under a known time the record's
 * score and grade; under an unknown time the engine's day range (VA2) where it is of the record, else the record's value
 * where the engine does not list it as changing and none (null: `undetermined`, R-U) where it does. One lookup for the
 * strata and the Vargas view's own surfaces (the Viṃśopaka bala table, the Matrix's score cell, the Grid's card), so one
 * quantity reads one way on one screen. Null where the scheme does not score the graha.
 */
export function vimshopakaDay(chart: ChartResult, scheme: VimshopakaScheme, p: PlanetId, vr: Varies = variesOf(chart)): VimshopakaDay | null {
  const v = chart.vargas.vimshopaka[scheme][p]
  if (!v) return null
  const listed = vimshopakaVaries('score', scheme, p, vr)
  const gradeListed = vimshopakaVaries('grade', scheme, p, vr)
  const r = vr.any ? chart.unknownTime?.vimshopakaDayRange?.[scheme]?.[p] : undefined
  const dayRange = !vr.any || (r !== undefined && dayRangeOf(v, r, listed, gradeListed))
  const range = dayRange ? r : undefined
  return {
    range,
    dayRange,
    score: range ? range.score : dayRange || !listed ? { lo: v.score, hi: v.score } : null,
    grades: range ? range.grades : dayRange || !gradeListed ? [v.grade] : null,
  }
}

/**
 * A score over the birth day as the strata and the Vargas view's tables print it (IN-strata §4): `9.82` where it holds,
 * the day's `9.15–14.00` (each truncated to 2 decimals, an en dash, no spaces) where the day changes it, `undetermined`
 * where none is known.
 */
export function scoreDayText(sd: DayRange | null): string {
  return sd === null ? UNDETERMINED : sd.lo === sd.hi ? truncFixed(sd.lo, 2) : `${truncFixed(sd.lo, 2)}–${truncFixed(sd.hi, 2)}`
}

/** The title of a score the birth day changes (IN-strata §4): `Over the birth day: 9.15 to 14.00 (the birth time is unknown).` */
export function scoreRangeTitle(sd: DayRange): string {
  return `Over the birth day: ${truncFixed(sd.lo, 2)} to ${truncFixed(sd.hi, 2)} (the birth time is unknown).`
}

/**
 * The title of a grade the birth day changes, printed as the bands it spans (IN-strata §4): `Over the birth day: Some
 * good effects and Middling. Grades of BPHS 7.26–27, …`, the grades' words as the caller joins them.
 */
export function gradesDayTitle(grading: CalcSettings['vargas']['vimshopaka']['grading'], words: string): string {
  return `Over the birth day: ${words}. ${gradeBandsTitle(grading)}`
}

/**
 * Whose weights the scheme uses (vargas §7.1), in the Viṃśopaka table's note and the card's title: the Saptavarga by the
 * order chosen in Settings, named as its option is (`SAPTAVARGA_WEIGHTS_NAMES`); every other scheme by Parāśara's.
 */
export function weightsLabel(scheme: VimshopakaScheme, saptavargaWeights: CalcSettings['vargas']['vimshopaka']['saptavargaWeights']): string {
  return `${scheme === 'saptavarga' ? SAPTAVARGA_WEIGHTS_NAMES[saptavargaWeights] : 'Parāśara'} weights`
}

export interface ShashtiamsaRow {
  point: PointId
  /** 1..60: the part of the sign the point is in (the D60 chart's 0-based part, plus one). */
  part: number | null
  /** 1..60, the engine's number in the odd-sign list (even signs count back under Santhanam's reading). */
  number: number
  /** The engine's name for the part, in IAST (model/vargaNames `deityName`). */
  name: string
  /** The same name in Devanagari (planetFacts `SHASHTIAMSA_SPELLED`, by the engine's number), or null if it has none. */
  deva: string | null
  nature: 'benefic' | 'malefic'
  /** The number and name change with an unknown birth time (`vargas.shashtiamsa.<P>`, the §5.1 walk). */
  varies: boolean
  /**
   * The nature (benefic or malefic) changes with an unknown birth time: the engine's nature key
   * `vargas.shashtiamsa.<P>.nature` (Varies `natureKeyed`). A graha whose Ṣaṣṭyaṃśa changes within the day can keep its
   * nature all day: on 1980-03-15 at Chennai Mars goes from 12 (Purīṣaka) to 11 (Māyā), Mercury from 31 (Mṛtyu) to 30
   * (Gulika) and Venus through 31, 32 and 33 (Mṛtyu, Kāla, Dāvāgni), malefic all day each, while the Sun's 59, 58 and 57
   * (Bhramaṇa, Payodhi, Amṛta) are malefic, then benefic (Wave 2A residue, QA, ruling W14). From an engine that does not
   * list the nature apart, the Ṣaṣṭyaṃśa's own key stands in: a "may vary", never a missed one.
   */
  natureVaries: boolean
  /**
   * The part (1..60) changes with an unknown birth time: the D60's sign-and-part key `vargas.D60.<P>` (unknown-time
   * UT-7.2), which flags every change of the part. Not `vargas.shashtiamsa.<P>`: under Santhanam's reading an even sign
   * counts back, so a graha crossing from an odd sign's last part into the next sign's first keeps its Ṣaṣṭyaṃśa (60,
   * Candrarekhā) while its part goes from 60 to 1. Saturn on the e2e chart, Chennai 15 Mar 1980 (Virgo 0°01′ at 00:00,
   * Leo 29°56′ at 23:59), is part 1 until about 05:00 and 60 after it, under one name all day (U8a Wave 2A close).
   */
  partVaries: boolean
}

/** The D60 names column: the engine's Ṣaṣṭyaṃśa of the Lagna and the nine grahas (vargas §5.1). */
export function shashtiamsaRows(chart: ChartResult): ShashtiamsaRow[] {
  const vr = variesOf(chart)
  const out: ShashtiamsaRow[] = []
  for (const point of VARGA_ROWS) {
    const s = chart.vargas.shashtiamsa[point]
    if (!s) continue
    const p = chart.vargas.charts.D60?.positions[point]?.part
    out.push({
      point,
      part: p === undefined ? null : p + 1,
      number: s.number,
      name: deityName('D60', s.name),
      deva: SHASHTIAMSA_SPELLED[s.number - 1]?.deva ?? null,
      nature: s.nature,
      varies: vr.has(`vargas.shashtiamsa.${point}`),
      natureVaries: vr.has(`vargas.shashtiamsa.${point}${vr.natureKeyed ? '.nature' : ''}`),
      partVaries: partVaries(vr, 'D60', point),
    })
  }
  return out
}

/**
 * The two horās of the Parāśara D2 (BPHS 6.5–6: in an odd sign the first half is the Sun’s horā and the second the
 * Moon’s, in an even sign the reverse; the engine charts the Sun’s horā as Leo and the Moon’s as Cancer, so every point
 * of this D2 is in one of those two signs). The Vargas grid draws this D2 as its two halves, the Sun’s above the
 * Moon’s, the way the text reads it, instead of a twelve-house chart with ten empty houses (QA coh-q3, DESIGN 08 one
 * screen: in the twelve-house form six bodies in one North corner triangle or one South / East cell are not whole at
 * the 202 px tile edge in about a third of births, and the tile was drawn double).
 */
export interface HoraHalf {
  /** The engine's D2 sign, 1..12: Leo (5) or Cancer (4). */
  sign: number
  /** The horā's lord, the lord of that sign (a table lookup): Su for Leo, Mo for Cancer. */
  lord: PlanetId
  /** The tokens of the half, in the chart's cell order (`sortInCell`). */
  tokens: ChartToken[]
}

/** Leo (the Sun’s horā) above Cancer (the Moon’s), signs 1..12: the order of BPHS 6.5 and of the tile’s caption `Su/Mo halves`. */
export const HORA_SIGNS: readonly number[] = [5, 4]

/**
 * The halves of a D2 tile, or null when the D2 is not drawn as its horās: a method other than Parāśara, or any token
 * (a graha, the Lagna, an extra point) the engine puts outside Cancer and Leo. No astrology: the engine's signs grouped,
 * and each sign's lord looked up.
 */
export function horaHalves(set: ChartTokenSet | null, method: string, order: 'longitude' | 'canonical'): HoraHalf[] | null {
  if (!set || set.varga !== 'D2' || set.from !== 'lagna' || method !== 'parashara') return null
  if (set.tokens.some((t) => !HORA_SIGNS.includes(t.sign))) return null
  return HORA_SIGNS.map((sign) => ({ sign, lord: SIGN_LORD[sign - 1] as PlanetId, tokens: sortInCell(set.tokens.filter((t) => t.sign === sign), order) }))
}

/** The marker letters a chart draws (ChartView): R and C in Latin labels, व and अ under the Devanagari script. */
export function markerLetters(script: 'en' | 'hi'): { R: string; C: string } {
  return script === 'hi' ? { R: 'व', C: 'अ' } : { R: 'R', C: 'C' }
}

/** What a horā token draws after its abbreviation: its marker run, each letter with its open flag, and its arrow. */
export interface HoraMarks {
  /** The marker run: the R where the graha is retrograde, then the C where the class draws one and it is combust. */
  mk: string
  /** The run's letters, each open (`vy`) where the engine leaves that fact open (chartScene `markParts`). */
  parts: MarkPart[]
  /** The ↑ / ↓ dignity arrow where the class draws arrows, else null. */
  arrow: 'up' | 'down' | null
}

/**
 * A horā token's marks, as chartScene draws a chart token at the same size class (`packToken`, `markParts`; DESIGN §4.1
 * size table, D26): XS draws the R only and no arrow; S and up draw the R, the C and the ↑ / ↓ arrow. The grid's one
 * edge rises into S for a chart with a tile not whole below 216 px (U8.md §3 "One edge"), and there the horā tile
 * draws what the tiles beside it draw (QA Wave 2A close: it drew the R only in every class, so Jupiter exalted and
 * Mars debilitated in Cancer, the Moon's horā, lost their arrows in this tile alone). A varga's C is never set
 * (combustion is a D1 fact: labels `chartTokenSet`), so the C appears only where the token carries one. A lookup of
 * the token's flags; no astrology.
 */
export function horaMarks(t: ChartToken, z: Pick<SizeClass, 'marks' | 'arrows'>, letters: { R: string; C: string }): HoraMarks {
  const mk = (t.retro ? letters.R : '') + (t.combust && z.marks === 'RC' ? letters.C : '')
  return { mk, parts: mk ? markParts(mk, t, letters) : [], arrow: z.arrows ? t.arrow : null }
}

// ---------------------------------------------------------------------------------------------------
// The grid's one tile edge (U8.md §3 "One edge")
// ---------------------------------------------------------------------------------------------------

/**
 * The greatest edge the grid looks to: chartScene's TILE_DOUBLE_MAX, where every load packs in every style at DPR 1 and
 * 2 (chartScene.test.ts, U2.md §6), so a search that reaches it ends on a whole chart.
 */
export const TILE_EDGE_CAP = TILE_DOUBLE_MAX

/** One edge judged in a search, and the tiles not whole there (none: the edge the search settled on). */
export interface EdgeProbe {
  e: number
  not: readonly string[]
}

/**
 * The search for the Vargas grid's one tile edge: the least edge, from the tile floor (chartScene TILE_EDGE, 202) up,
 * at which every chart tile of the view is whole (ChartView `onFit`: every body at its class's own type, no chip). The
 * grid's small multiples share that edge, so every frame stands on its row's and its column's lines and the tiles read
 * in BPHS order (no tile is drawn double: a 2 × 2 span is square only where the column gap is the row gap plus the
 * title row, which a grid spread edge to edge does not keep, U8.md §3).
 *
 * Whole is not monotonic in the edge (chartScene's size class steps its type up at 216, 324 and 444, and the device
 * grid moves a token by a pixel), so the search steps one pixel at a time and never skips an edge. A tile found not
 * whole joins the suspects, which judge every later edge; an edge where the suspects are all whole is judged by every
 * tile before it is taken. Every edge below the one taken has a tile not whole there (`log`), so it is the least.
 */
export interface EdgeSearch {
  /** The edge every tile is drawn at: the last search's, kept while a new one runs, so nothing is redrawn meanwhile. */
  edge: number
  /** The edge judged now; null once the search has settled. */
  probe: number | null
  /** Whether every tile judges `probe` (the first edge, and every edge the suspects hold at), or only the suspects. */
  all: boolean
  /** The tiles found not whole at an edge so far: each judges every later edge. */
  suspects: readonly string[]
  /** Every edge judged, in order, with the tiles not whole there; the last, with none, is the edge settled on. */
  log: readonly EdgeProbe[]
  /** A count of the rounds judged, so a host can tell one round's answers from the last's. */
  round: number
}

/**
 * A new search from the tile floor; `edge` is the edge the tiles stay drawn at until it settles, `round` the first
 * round's count (past the last search's, so an answer to that search is never taken for one to this).
 */
export function edgeSearchStart(edge: number = TILE_EDGE, round = 0): EdgeSearch {
  return { edge, probe: TILE_EDGE, all: true, suspects: [], log: [], round }
}

/** The tiles that judge the search's current edge (none once it has settled). */
export function edgeJudges(s: EdgeSearch, tiles: readonly string[]): readonly string[] {
  if (s.probe === null) return []
  return s.all ? tiles : tiles.filter((t) => s.suspects.includes(t))
}

/** The search after a round: `not` are the judges not whole at its edge. */
export function edgeSearchStep(s: EdgeSearch, not: readonly string[]): EdgeSearch {
  const p = s.probe
  if (p === null) return s
  const round = s.round + 1
  if (not.length === 0) {
    // the suspects hold here: every tile judges this edge before it is taken
    if (!s.all) return { ...s, all: true, round }
    return { ...s, edge: p, probe: null, log: [...s.log, { e: p, not: [] }], round }
  }
  const log = [...s.log, { e: p, not: [...not] }]
  const suspects = [...s.suspects, ...not.filter((t) => !s.suspects.includes(t))]
  // nothing past the cap is looked at; there every load packs (TILE_EDGE_CAP), so this does not happen
  if (p >= TILE_EDGE_CAP) return { edge: TILE_EDGE_CAP, probe: null, all: true, suspects, log, round }
  return { edge: s.edge, probe: p + 1, all: false, suspects, log, round }
}

/**
 * Whether a settled search starts again on a tile's answer at the drawn edge: only where the tile is not whole there
 * and the search's own record has it whole there (its fonts arrived, say). An answer the record already holds starts
 * nothing, so a search that ended at the cap on a tile not whole there is not run again, and again, without end.
 */
export function edgeRestarts(s: EdgeSearch, tile: string, at: number, fits: boolean): boolean {
  if (s.probe !== null || fits || at !== s.edge) return false
  const last = s.log[s.log.length - 1]
  return !(last !== undefined && last.e === s.edge && last.not.includes(tile))
}

/** The search run to its end at once, for a host (a test) that can judge any tile at any edge itself. */
export function searchTileEdge(tiles: readonly string[], whole: (tile: string, edge: number) => boolean): EdgeSearch {
  let s = edgeSearchStart()
  while (s.probe !== null) {
    const p = s.probe
    s = edgeSearchStep(s, edgeJudges(s, tiles).filter((t) => !whole(t, p)))
  }
  return s
}
