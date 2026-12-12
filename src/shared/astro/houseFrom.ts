/**
 * GO6 `houseFrom` and DA4 `lordRelation` (docs/spec/redesign/IR-SKY.md §5): the inclusive sign count, the reference
 * counted as 1 (jaimini-misc §0.2, yogas §1.1, functional §0, display §5.2, the bhakūṭa counts of compatibility §2.7).
 * D24: the one implementation, used by the engine and the renderer alike. Pure and DOM-safe: no sweph, no Node; an
 * argument that is not a sign index throws a plain RangeError.
 */

/** IR-SKY §5.1: a `number` that is an integer 0 … 11 (`−0` passes and counts as 0); otherwise a RangeError naming it. */
function checkSign(x: unknown, name: string): number {
  if (typeof x !== 'number' || !Number.isInteger(x) || x < 0 || x > 11) throw new RangeError(`${name} must be a sign index 0..11`)
  return x
}

/**
 * The house that `sign` occupies counted from `refSign`, the reference counted as 1: `((sign − refSign) mod 12) + 1`,
 * in 1 … 12 (IR-SKY §5.1). The counted sign comes first, the reference second (yogas §1.1 `houseFrom(X, R)`).
 */
export function houseFrom(sign: number, refSign: number): number {
  const s = checkSign(sign, 'sign')
  const r = checkSign(refSign, 'refSign')
  return ((((s - r) % 12) + 12) % 12) + 1
}

/** DA4: the two inclusive counts between two signs (Muhūrta Cintāmaṇi 6.31's pairs: 6/8, 9/5, 2/12, …). */
export interface LordRelation {
  /** The house of `bSign` counted from `aSign`. */
  bFromA: number
  /** The house of `aSign` counted from `bSign`. */
  aFromB: number
}

/**
 * DA4 (IR-SKY §5.1): `bFromA = houseFrom(bSign, aSign)`, `aFromB = houseFrom(aSign, bSign)`. They sum to 14 when the
 * signs differ and are (1, 1) when they are equal. The caller resolves each lord to its D1 sign.
 */
export function lordRelation(aSign: number, bSign: number): LordRelation {
  const a = checkSign(aSign, 'aSign')
  const b = checkSign(bSign, 'bSign')
  return { bFromA: houseFrom(b, a), aFromB: houseFrom(a, b) }
}
