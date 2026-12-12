/**
 * The nakṣatra wheel's graha rings over generated skies (HARD-PROBLEM PROTOCOL: the rule over many seeded inputs, never
 * pinned instants alone); the generator and the audit are in ./wheelSkies.ts, which says what is checked. Two seeds:
 * the layout passing one seed's 240 skies said nothing of the next (U5 f2: seeds 1, 2, 3, 7 and 99 had 1–4 faulty skies
 * each when 20261209 had none), so the second is one of those, and test/ui/wheel-stellia.test.ts adds the stellia.
 */
import { describe, expect, it } from 'vitest'
import { audit, cases } from './wheelSkies'

const N = 240
const SLICES = 8

for (const seed of [20261209, 99]) {
  const ALL = cases(seed, N)
  describe(`the graha rings over ${N} generated skies, seed ${seed} (both charts and generated natal charts, every orientation and direction)`, () => {
    for (let s = 0; s < SLICES; s++)
      it(`skies ${s * (N / SLICES)}–${(s + 1) * (N / SLICES) - 1}: every graha drawn, no fault; every centre inside its sign; caps and rails kept; no leader along the Lagna line`, () => {
        const bad: string[] = []
        for (const c of ALL.slice(s * (N / SLICES), (s + 1) * (N / SLICES))) {
          const f = audit(c)
          if (f.length) bad.push(`${c.name}\n    ${f.join('\n    ')}`)
        }
        expect(bad, bad.slice(0, 6).join('\n')).toEqual([])
      })
  })
}
