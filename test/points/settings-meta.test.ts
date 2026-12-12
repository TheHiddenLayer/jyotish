/**
 * Settings catalogue unit `points` (settingsMeta/points.ts) against docs/spec/points.md §7.4, §10 D-14 and §12:
 * - both node-reversal switches carry DISPUTED, because the sources disagree on exactly what they decide: Ketu's sign
 *   only (PVR §10.6 and his Exercise 16 answer, E9-AR-09; JUS 1.1.10 viparītaṃ ketoḥ) against either node's sign
 *   (BPHS ch. 31 in Santhanam's and Sharma's translations; the JUS variant rāhuketvoḥ);
 * - every reading of the Jaimini Upadeśa Sūtras is marked unverified (§12: read only through JUS-SB and PSS, no critical
 *   edition).
 */
import { describe, expect, it } from 'vitest'
import { ITEMS } from '../../src/renderer/src/model/settingsMeta/points'

const item = (key: string): (typeof ITEMS)[number] => {
  const i = ITEMS.find((m) => m.technical.key === key)
  if (i === undefined) throw new Error(`settingsMeta/points has no ${key}`)
  return i
}
const sources = (key: string): string[] => item(key).disputed?.sources ?? []

describe('settingsMeta/points: node reversal (points §7.4, §10 D-14)', () => {
  it('ketuReversal names the three readings: none, Ketu’s sign (PVR, JUS 1.1.10), either node (BPHS ch. 31)', () => {
    const s = sources('points.argala.ketuReversal')
    expect(s).toHaveLength(3)
    expect(s[0]).toMatch(/^Off: no reversal/)
    // Initials are spaced, one style across the catalogue (U8a brief item 1).
    expect(s[1]).toMatch(/^At Ketu’s sign: P\. V\. R\. Narasimha Rao/)
    expect(s[1]).toContain('Upadeśa Sūtras 1.1.10 (viparītaṃ ketoḥ')
    expect(s[2]).toMatch(/^At either node’s sign/)
    // Updated (U8a f2, QA: one BPHS translation was named five ways across Settings): each translator in full, the
    // English text as the specs record it, "attributed to G. C. Sharma" (dashas §0.1, functional BPHS-G)
    expect(s[2]).toContain('BPHS ch. 31 in R. Santhanam’s translation and in the one attributed to G. C. Sharma')
  })

  it('rahuReversal is DISPUTED too: Ketu’s sign only (off) against either node’s sign (on)', () => {
    const s = sources('points.argala.rahuReversal')
    expect(s).toHaveLength(2)
    expect(s[0]).toMatch(/^Ketu’s sign only \(off\): P\. V\. R\. Narasimha Rao/)
    // E9-AR-09: PVR's own worked table counts Rāhu's sign (Le) forwards
    expect(s[0]).toContain('Exercise 16 answer counts Rāhu’s sign forwards')
    expect(s[1]).toMatch(/^Either node’s sign \(on\): BPHS ch\. 31 in R\. Santhanam’s translation and in the one attributed to G\. C\. Sharma/)
    expect(s[1]).toContain('rāhuketvoḥ')
  })

  it('every Jaimini Upadeśa Sūtras reading is marked unverified (points §12)', () => {
    const cited = ITEMS.flatMap((i) => i.disputed?.sources ?? []).filter((t) => t.includes('Upadeśa Sūtras'))
    expect(cited).toHaveLength(4)
    for (const t of cited) expect(t, t).toMatch(/\bunverified\)/)
  })
})
