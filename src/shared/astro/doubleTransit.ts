/**
 * GO2's gocara relation and GO3's double transit (docs/spec/redesign/IR-GO.md §3.1, §4.2 step 5, §4.3). D24: the one
 * implementation, used by the engine (src/engine/transitSpans.ts) and available to the renderer. Pure and DOM-safe: no
 * sweph, no Node; an argument outside its domain throws a plain RangeError, as `houseFrom` does.
 *
 * A transiting Jupiter or Saturn relates to a target sign when it occupies it or aspects it with its whole-sign graha
 * dṛṣṭi (BPHS 26.2–5). The double transit of a bhāva holds while both relate to one of its target signs (K. N. Rao, as
 * two of his readers state it; IR-GO §4.1).
 */
import { houseFrom } from './houseFrom'

/** IR-GO §3.1 (BPHS 26.2–5): the houses, counted inclusively from the transiting graha's sign, that it aspects. */
export const GOCARA_ASPECT_HOUSES: Readonly<{ Ju: readonly [5, 7, 9]; Sa: readonly [3, 7, 10] }> = Object.freeze({
  Ju: Object.freeze([5, 7, 9] as const),
  Sa: Object.freeze([3, 7, 10] as const),
})

/** A sign index 0 … 11, else a RangeError naming the argument. */
function checkSign(x: unknown, name: string): number {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x > 11) throw new RangeError(`${name} must be a sign index 0..11`)
  return x
}

/** IR-GO §3.1: 1 when `body` in `sign` occupies `target`, the aspected house when it aspects it, else null. */
export function gocaraRelation(body: 'Ju' | 'Sa', sign: number, target: number): 1 | 3 | 5 | 7 | 9 | 10 | null {
  if (body !== 'Ju' && body !== 'Sa') throw new RangeError(`body must be 'Ju' or 'Sa'`)
  const n = houseFrom(target, sign)
  if (n === 1) return 1
  const houses: readonly number[] = GOCARA_ASPECT_HOUSES[body]
  return houses.includes(n) ? (n as 3 | 5 | 7 | 9 | 10) : null
}

/** IR-GO §4.2 step 5: [xSign] or [xSign, lordSign] (one entry when equal). */
export function doubleTransitTargets(xSign: number, variant: 'x' | 'xOrLordSign', lordSign: number): number[] {
  const x = checkSign(xSign, 'xSign')
  const lord = checkSign(lordSign, 'lordSign')
  if (variant === 'x') return [x]
  if (variant === 'xOrLordSign') return lord === x ? [x] : [x, lord]
  throw new RangeError(`variant must be 'x' or 'xOrLordSign'`)
}

interface SignSpanLike {
  start: number
  end: number
  sign: number
}

/** The spans must tile [list[0].start, last.end): finite, non-empty, each start the previous end; signs 0 … 11. */
function checkTiling(list: readonly SignSpanLike[], name: string): void {
  if (!Array.isArray(list) || list.length === 0) throw new RangeError(`${name} must be a non-empty list of spans`)
  list.forEach((s, i) => {
    if (!(Number.isFinite(s.start) && Number.isFinite(s.end) && s.start < s.end)) throw new RangeError(`${name}[${i}] is not a span start < end`)
    if (i > 0 && s.start !== (list[i - 1] as SignSpanLike).end) throw new RangeError(`${name}[${i}] does not start where ${name}[${i - 1}] ends`)
    checkSign(s.sign, `${name}[${i}].sign`)
  })
}

/**
 * IR-GO §4.3: the maximal spans of [start, end) in which Jupiter and Saturn both relate to some target, in time order.
 * `ju` and `sa` are each graha's sign spans tiling the same [start, end). The inclusive reading (§4.1): Jupiter and
 * Saturn may relate to different targets. Each elementary interval between consecutive span ends is in when both
 * relate; touching intervals that are in merge.
 */
export function doubleTransitSpansOf(
  ju: readonly { start: number; end: number; sign: number }[],
  sa: readonly { start: number; end: number; sign: number }[],
  targets: readonly number[],
): { start: number; end: number }[] {
  checkTiling(ju, 'ju')
  checkTiling(sa, 'sa')
  if (!Array.isArray(targets) || targets.length === 0) throw new RangeError('targets must be a non-empty list of signs')
  targets.forEach((t, i) => checkSign(t, `targets[${i}]`))
  const start = (ju[0] as SignSpanLike).start
  const end = (ju[ju.length - 1] as SignSpanLike).end
  if ((sa[0] as SignSpanLike).start !== start || (sa[sa.length - 1] as SignSpanLike).end !== end) {
    throw new RangeError('ju and sa must tile the same [start, end)')
  }
  const relates = (body: 'Ju' | 'Sa', sign: number): boolean => targets.some((T) => gocaraRelation(body, sign, T) !== null)
  const out: { start: number; end: number }[] = []
  let i = 0
  let j = 0
  let t = start
  // walk the elementary intervals [t, next): each lies inside one span of each graha
  while (t < end) {
    const a = ju[i] as SignSpanLike
    const b = sa[j] as SignSpanLike
    const next = Math.min(a.end, b.end)
    if (relates('Ju', a.sign) && relates('Sa', b.sign)) {
      const last = out[out.length - 1]
      if (last !== undefined && last.end === t) last.end = next
      else out.push({ start: t, end: next })
    }
    if (a.end === next) i += 1
    if (b.end === next) j += 1
    t = next
  }
  return out
}
