// spec jaimini-misc §7, test vectors T-AR (AR-01, single-pada table, Upapada, CL-01..07).
// AR-02..05 (charts C-A/B/C) are end-to-end in charts.test.ts.
import { describe, expect, it } from 'vitest'
import type { PlanetId } from '@shared/types'
import { arudhaFromLordSign, arudhaPadas, resolveCoLord } from '@engine/jaimini'
import { mergeCalcSettings } from '@engine/settings'
import { lonOf, sg, signChart } from './helpers'

const DEF = mergeCalcSettings({})
const SINGLE = mergeCalcSettings({ jaimini: { arudha: { coLord: 'parashariSingle' } } })
const SINGLE_PARITY = mergeCalcSettings({ jaimini: { arudha: { coLord: 'parashariSingle', upapadaHouse: 'byLagnaParity' } } })

describe('AR-01 [PUB-PVR §9.2 Example 29, Chart 1]', () => {
  // Nodes are not given in the source; co-lords stated resolved as Ma (Sc) / Sa (Aq) → parashariSingle.
  const lons = signChart({ Su: 'Pi', Mo: 'Ge', Ma: 'Ar', Me: 'Pi', Ju: 'Ar', Ve: 'Pi', Sa: 'Ar', Ra: 'Le', Ke: 'Aq' })
  const exp = ['Ge', 'Le', 'Vi', 'Le', 'Ar', 'Ge', 'Ta', 'Cp', 'Cp', 'Vi', 'Ta', 'Li'].map(sg)

  it('A1..A12', () => {
    const r = arudhaPadas(sg('Vi'), lons, SINGLE)
    expect(r.padas.map((p) => p.sign)).toEqual(exp)
    expect(r.padas.map((p) => p.house)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(r.al).toBe(sg('Ge'))
    expect(r.coLords.scorpio).toMatchObject({ lord: 'Ma', rule: 'parashariSingle' })
    expect(r.coLords.aquarius).toMatchObject({ lord: 'Sa', rule: 'parashariSingle' })
  })

  it('Upapada: twelfth → Li; byLagnaParity (Vi even) → A2 = Le', () => {
    const a = arudhaPadas(sg('Vi'), lons, SINGLE)
    expect(a.ul).toBe(sg('Li'))
    expect(a.ulHouse).toBe(12)
    const b = arudhaPadas(sg('Vi'), lons, SINGLE_PARITY)
    expect(b.ul).toBe(sg('Le'))
    expect(b.ulHouse).toBe(2)
  })

  it('A1 exception flag: lord in 7th → pada in 1st → 10th from it', () => {
    const r = arudhaPadas(sg('Vi'), lons, SINGLE)
    expect(r.padas[0]).toMatchObject({ lordUsed: 'Me', exceptionApplied: true })
  })
})

describe('single-pada vectors (BPHS 29.4-5; PVR §9.2 step 5)', () => {
  const rows: [string, string, string, string][] = [
    ['Ar', 'Ar', 'Cp', 'Ar'],
    ['Ar', 'Li', 'Cp', 'Ar'],
    ['Ar', 'Cn', 'Cn', 'Li'],
    ['Ar', 'Cp', 'Cn', 'Li'],
    ['Ar', 'Ta', 'Ge', 'Ge'],
    ['Ar', 'Pi', 'Aq', 'Aq'],
    ['Vi', 'Vi', 'Ge', 'Vi'],
    ['Vi', 'Pi', 'Ge', 'Vi'],
    ['Vi', 'Sg', 'Sg', 'Pi'],
    ['Vi', 'Ge', 'Sg', 'Pi'],
    ['Cn', 'Le', 'Vi', 'Vi'],
    ['Aq', 'Sc', 'Ta', 'Le'],
  ]
  it.each(rows)('H %s, lord in %s → bphs %s, none %s', (h, l, bphs, none) => {
    const b = arudhaFromLordSign(sg(h), sg(l), 'bphs')
    expect(b.sign).toBe(sg(bphs))
    expect(b.exceptionApplied).toBe(bphs !== none)
    expect(arudhaFromLordSign(sg(h), sg(l), 'none')).toEqual({ sign: sg(none), exceptionApplied: false })
  })

  it('exhaustive: with bphs exceptions a pada is never the house sign or its 7th', () => {
    for (let h = 0; h < 12; h++) {
      for (let l = 0; l < 12; l++) {
        const a = arudhaFromLordSign(h, l, 'bphs').sign
        expect(a).not.toBe(h)
        expect(a).not.toBe((h + 6) % 12)
      }
    }
  })
})

describe('co-lord selection pvrStrength [PUB-PVR §15.5.1]', () => {
  const resolve = (signs: Record<PlanetId, string>, sign: 7 | 10, lonOverride: Partial<Record<PlanetId, number>> = {}) =>
    resolveCoLord(sign, { ...signChart(signs), ...lonOverride }, DEF)

  it('CL-01 SA in Pi with MA and SU; RA in Ar with JU → SA (rule 1)', () => {
    const r = resolve({ Sa: 'Pi', Ma: 'Pi', Su: 'Pi', Ra: 'Ar', Ju: 'Ar', Ke: 'Li', Mo: 'Ge', Me: 'Ge', Ve: 'Ge' }, 10)
    expect(r).toEqual({ sign: 10, lord: 'Sa', candidates: ['Sa', 'Ra'], rule: 1 })
  })

  it('CL-02 SA in Ge with ME; RA in Ar; MA in Le; JU in Ta → SA (rule 2: 2 vs 1)', () => {
    // Su placed with Rahu so that rule 1 ties (1 vs 1) and rule 2 decides, as in the worked example.
    const r = resolve({ Sa: 'Ge', Me: 'Ge', Ra: 'Ar', Su: 'Ar', Ma: 'Le', Ju: 'Ta', Ke: 'Li', Mo: 'Cp', Ve: 'Cp' }, 10)
    expect(r).toMatchObject({ lord: 'Sa', rule: 2 })
  })

  it('CL-03 SA in Li, RA in Cn, tie after rules 1-2 → SA (rule 3: exalted)', () => {
    // Rule 2 tie: Ju (Ta) and Me (Aq) aspect both Li and Cn; Ve (Le, dispositor of Sa) aspects Li;
    // Mo (Sc, dispositor of Ra) aspects Cn → 3 vs 3.
    const r = resolve({ Sa: 'Li', Ra: 'Cn', Ke: 'Cp', Ju: 'Ta', Me: 'Aq', Ve: 'Le', Mo: 'Sc', Su: 'Ge', Ma: 'Ge' }, 10)
    expect(r).toMatchObject({ lord: 'Sa', rule: 3 })
  })

  it('CL-04 MA in Ge, KE in Aq, tie after 1-3 → MA (rule 4: dual > fixed)', () => {
    const r = resolve({ Ma: 'Ge', Ke: 'Aq', Ra: 'Le', Me: 'Ta', Sa: 'Ta', Ju: 'Ta', Su: 'Ta', Mo: 'Ta', Ve: 'Ta' }, 7)
    expect(r).toEqual({ sign: 7, lord: 'Ma', candidates: ['Ma', 'Ke'], rule: 4 })
  })

  it('CL-05 MA 23Li17, KE 5Cn54, tie after 1-4 → KE (rule 5: 24°06′ > 23°17′)', () => {
    const r = resolve(
      { Ma: 'Li', Ke: 'Cn', Ra: 'Cp', Ju: 'Ge', Me: 'Ge', Ve: 'Ge', Mo: 'Ge', Su: 'Ge', Sa: 'Ge' },
      7,
      { Ma: lonOf('Li 23°17′'), Ke: lonOf('Cn 5°54′'), Ra: lonOf('Cp 5°54′') },
    )
    expect(r).toMatchObject({ lord: 'Ke', rule: 5 })
  })

  it('CL-06 SA in Aq, RA elsewhere → RA (rule 0)', () => {
    const r = resolve({ Sa: 'Aq', Ra: 'Ge', Ke: 'Sg', Su: 'Ar', Mo: 'Ar', Ma: 'Ar', Me: 'Ar', Ju: 'Ar', Ve: 'Ar' }, 10)
    expect(r).toMatchObject({ lord: 'Ra', rule: 0 })
  })

  it('CL-07 Sc: MA with 2 others vs KE with 1 → MA; Aq: SA alone vs RA with 1 → RA [PUB-PVR Ex. 12 hint]', () => {
    const signs = { Ma: 'Cp', Su: 'Cp', Ve: 'Cp', Ke: 'Ta', Mo: 'Ta', Ra: 'Sc', Ju: 'Sc', Sa: 'Ge', Me: 'Pi' } as Record<PlanetId, string>
    expect(resolve(signs, 7)).toMatchObject({ lord: 'Ma', rule: 1 })
    expect(resolve(signs, 10)).toMatchObject({ lord: 'Ra', rule: 1 })
  })

  it('rule 0 mirrored: KE in Sc → take MA; both in the sign → continue to later rules', () => {
    expect(resolve({ Ke: 'Sc', Ra: 'Ta', Ma: 'Ar', Su: 'Ge', Mo: 'Ge', Me: 'Ge', Ju: 'Ge', Ve: 'Ge', Sa: 'Ge' }, 7)).toMatchObject({ lord: 'Ma', rule: 0 })
    // Sa and Ra both in Aq, nothing else differs until advancement: Sa 20°, Ra 30 − 5 = 25 → Ra (rule 5).
    const r = resolve(
      { Sa: 'Aq', Ra: 'Aq', Ke: 'Le', Su: 'Vi', Mo: 'Vi', Ma: 'Vi', Me: 'Vi', Ju: 'Vi', Ve: 'Vi' },
      10,
      { Sa: 300 + 20, Ra: 300 + 5 },
    )
    expect(r).toMatchObject({ lord: 'Ra', rule: 5 })
  })

  it('complete tie falls back to the Parashari single lord ([IMPL])', () => {
    // Sa and Ra both in Aq at advancements 15 and 30 − 15 = 15.
    const r = resolve({ Sa: 'Aq', Ra: 'Aq', Ke: 'Le', Su: 'Vi', Mo: 'Vi', Ma: 'Vi', Me: 'Vi', Ju: 'Vi', Ve: 'Vi' }, 10)
    expect(r).toMatchObject({ lord: 'Sa', rule: 'fallback' })
  })

  it('rule 3 honours dignity.nodeScheme (pvr: Rahu exalted in Ge)', () => {
    // Sa exalted in Li vs Ra in Ta. bphs47: Ra is also exalted (Ta) → rule 3 ties → rule 4: fixed Ta > movable
    // Li → Ra. pvr: Ra's exaltation is Ge, so only Sa is exalted → Sa by rule 3.
    const signs = { Sa: 'Li', Ra: 'Ta', Ke: 'Sc', Su: 'Ge', Mo: 'Ge', Ma: 'Ge', Me: 'Pi', Ju: 'Pi', Ve: 'Pi' } as Record<PlanetId, string>
    // Rule 2: Pi aspects Ge/Vi/Sg only, so Me/Ju never aspect Li or Ta; dispositors: Sa→Ve (Pi) no, Ra→Ve (Pi) no.
    const bphs = resolveCoLord(10, signChart(signs), DEF)
    expect(bphs).toMatchObject({ lord: 'Ra', rule: 4 })
    const pvr = resolveCoLord(10, signChart(signs), mergeCalcSettings({ jaimini: { dignity: { nodeScheme: 'pvr' } } }))
    expect(pvr).toMatchObject({ lord: 'Sa', rule: 3 })
  })

  it('arudhaPadas uses the resolved co-lord for Aq/Sc houses', () => {
    // CL-06 placement, lagna Aq: lord of A1 is Ra (in Ge): count Aq→Ge = 5, 5th from Ge = Li.
    const lons = signChart({ Sa: 'Aq', Ra: 'Ge', Ke: 'Sg', Su: 'Ar', Mo: 'Ar', Ma: 'Ar', Me: 'Ar', Ju: 'Ar', Ve: 'Ar' })
    const r = arudhaPadas(sg('Aq'), lons, DEF)
    expect(r.padas[0]).toMatchObject({ lordUsed: 'Ra', sign: sg('Li'), exceptionApplied: false })
    // parashariSingle: Sa in Aq itself → pada = 1st → 10th from Aq = Sc.
    expect(arudhaPadas(sg('Aq'), lons, SINGLE).padas[0]).toMatchObject({ lordUsed: 'Sa', sign: sg('Sc'), exceptionApplied: true })
  })
})
