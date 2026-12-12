// The matching settings catalogue against the spec's source register (docs/spec/compatibility.md §0.1, §10, §11):
// every doṣa-exception list is gated by VER-011 like the Kuja cancellations (VER-010), and the readings the spec
// records as disputed are shown with who holds each. Expected pages and holders are the spec's citations (§3.2, §3.3,
// §10 items 8–11 and 22), not values read from the catalogue.
import { describe, expect, it } from 'vitest'
import { ITEMS } from '../../src/renderer/src/model/settingsMeta/matching'

const item = (key: string): (typeof ITEMS)[number] => {
  const i = ITEMS.find((x) => x.technical.key === key)
  if (i === undefined) throw new Error(`no catalogue item ${key}`)
  return i
}

describe('matching settings catalogue: unverified and disputed flags (compatibility §0.1, §10, §11)', () => {
  it('every Kuja cancellation and every doṣa-exception list is flagged unverified (VER-010 / VER-011)', () => {
    for (const key of ['matching.kuja.cancellations', 'matching.doshas.nadiExceptions', 'matching.doshas.bhakootExceptions', 'matching.doshas.ganaExceptions']) {
      expect(item(key).unverified, key).toBe(true)
    }
  })

  it('bhakūṭa: nāḍī-śuddhi for every exception (Pīyūṣadhārā p. 343) vs alone (Tiwari pp. 157–158), mutual vs plain friendship (§10 items 8, 9, 10, 22)', () => {
    const b = item('matching.doshas.bhakootExceptions')
    const src = b.disputed?.sources ?? []
    expect(src.length).toBeGreaterThanOrEqual(2)
    const holding = (needle: RegExp): string[] => src.filter((x) => needle.test(x))
    expect(holding(/every exception/).join(' ')).toMatch(/Pīyūṣadhārā.*6\.32.*p\. 343/)
    expect(holding(/alone remove/).join(' ')).toMatch(/Tiwari.*pp\. 157–158/)
    expect(holding(/mutual friends/).join(' ')).toMatch(/Raman.*p\. 85.*Tiwari.*p\. 157/)
    expect(holding(/strong and friendly/).join(' ')).toMatch(/Vasiṣṭha.*Tiwari p\. 157/)
    // The help states the adopted reading as a reading, with its source, not as settled fact.
    expect(b.help).not.toContain('Each also needs different nāḍīs.')
    expect(b.help).toMatch(/nāḍīs differ, as the Pīyūṣadhārā reads Muhūrta Cintāmaṇi 6\.32/)
  })

  it('gaṇa: the Pītāmbarā’s “and” vs Atri read as “or” (§10 item 11)', () => {
    const g = item('matching.doshas.ganaExceptions')
    const src = g.disputed?.sources ?? []
    expect(src).toHaveLength(2)
    expect(src.find((x) => x.startsWith('Sign lords and navāṃśa lords'))).toMatch(/Pītāmbarā.*6\.30 and 6\.33/)
    expect(src.find((x) => x.startsWith('Sign lords or navāṃśa lords'))).toMatch(/Atri.*“or”/)
    expect(g.help).toMatch(/as the Pītāmbarā reads it/)
  })
})
