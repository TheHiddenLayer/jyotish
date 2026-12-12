/**
 * The transit ring where one sign holds five to eight grahas (HARD-PROBLEM PROTOCOL; U5 f2): 240 generated stellia
 * (`stellia`: half of them with the natal Lagna, and so its line, in the crowded sign) and the 1962 aṣṭagraha over a
 * Lagna moved through Makara (`ashtagraha`: 190 of its 192 cases put transit centres up to 18.56 px into the next
 * sign). Every rule of ./wheelSkies.ts `audit` holds on each: every graha drawn, no fault, every centre inside its own
 * sign, the caps and the rail rule kept, no leader along the Lagna line. U5 f3: #197 (eight transits in Vṛścika over a
 * natal stellium there, the separator at 75, Aries at the top, clockwise) put six centres 4.37–26.08 px into the next
 * sign: it has packings that keep every rule, which neither group packer found (`rowPack` in wheel.ts now does).
 */
import { describe, expect, it } from 'vitest'
import { ashtagraha, audit, stellia, type Case } from './wheelSkies'

/** The audit's findings for the cases c0 to c1 − 1, each under its case's name. */
const run = (all: readonly Case[], c0: number, c1: number): string[] => {
  const bad: string[] = []
  for (const c of all.slice(c0, c1)) {
    const f = audit(c)
    if (f.length) bad.push(`${c.name}\n    ${f.join('\n    ')}`)
  }
  return bad
}

const N = 240
const SLICES = 8
const STELLIA = stellia(1962, N)
describe(`the graha rings over ${N} generated stellia of five to eight grahas in one sign (seed 1962)`, () => {
  for (let s = 0; s < SLICES; s++)
    it(`stellia ${s * (N / SLICES)}–${(s + 1) * (N / SLICES) - 1}: every graha drawn, no fault; every centre inside its sign; caps and rails kept`, () => {
      const bad = run(STELLIA, s * (N / SLICES), (s + 1) * (N / SLICES))
      expect(bad, bad.slice(0, 6).join('\n')).toEqual([])
    })
})

const ASHTA = ashtagraha()
// Eight slices of 24, every case still audited (U5 f3): a sky of eight grahas in one sign takes the transit layout 0.7–1.0 s
// (measured on the 48 cases of the first quarter: 33.0 s), so a quarter's 48 ran past the 60 s test budget (64.1 s) when
// the gate ran the other wheel files beside it.
const ASHTA_SLICES = 8
describe(`the 1962 aṣṭagraha in Makara over a Makara Lagna (${ASHTA.length} cases: both charts, eight Lagnas, every orientation and direction, three instants)`, () => {
  for (let s = 0; s < ASHTA_SLICES; s++)
    it(`cases ${(s * ASHTA.length) / ASHTA_SLICES}–${((s + 1) * ASHTA.length) / ASHTA_SLICES - 1}: every graha drawn, no fault; every centre inside its sign; caps and rails kept`, () => {
      const bad = run(ASHTA, (s * ASHTA.length) / ASHTA_SLICES, ((s + 1) * ASHTA.length) / ASHTA_SLICES)
      expect(bad, bad.slice(0, 6).join('\n')).toEqual([])
    })
})
