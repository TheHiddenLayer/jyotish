/**
 * The status bar's give-way order (shell/statusOrder.ts): what the chart header says again on the screen gives way
 * first, and only while the header says it there. INT-R q2: at 150 % the folded identity row drew the calculation chip
 * as its icon and the status bar still let the profile go first, so "Default calculation" was on no part of the
 * screen. INT-R q3: the same in a short window whose header had scrolled away, and on the sample chart at 200 %, whose
 * long save state left no room for the profile (it gave way before the save state).
 * INT-R q1 (cohesion): the ayanāṃśa's value has the profile's guarantee. A `bare` identity row draws the ayanāṃśa chip
 * as its name (`Raman`), and the bar let the ayanāṃśa go before the vault state and the versions, so at 200 % of 1280 its
 * value was on no part of the screen (and with the header scrolled away at 150 % and 200 %). The profile, the
 * ayanāṃśa and the versions do not fit the 640 CSS px bar together, so the versions now give way before both.
 */
import { describe, expect, it } from 'vitest'
import { dropOrder, STATUS_ITEMS } from '../../src/renderer/src/shell/statusOrder'

describe('status bar give-way order (statusOrder.ts)', () => {
  it('lets the profile and the ayanāṃśa go first while the chart header shows both (the order the bar always had)', () => {
    expect(dropOrder({ profile: true, ayanamsa: true })).toEqual(['profile', 'ayanamsa', 'nodes', 'houses', 'dasha', 'store', 'versions'])
  })

  // Updated (INT-R q1): the profile outlasted all but the versions and gave way before them; it outlasts the versions
  // too now, so the guarantee holds in a bar too narrow for the profile and the versions together.
  it('keeps the profile until everything else has gone while the calculation chip is its icon', () => {
    const order = dropOrder({ profile: false, ayanamsa: true })
    expect(order).toEqual(['ayanamsa', 'nodes', 'houses', 'dasha', 'store', 'versions', 'profile'])
    expect(order.indexOf('profile')).toBeGreaterThan(order.indexOf('store'))
  })

  // Updated (INT-R q1): the ayanāṃśa gave way before the vault state and the profile before the versions, so a 640 px
  // bar showed `Vault encrypted · saved`, the profile and the versions, and the ayanāṃśa's value only in the `+n` list.
  it('restates nothing while the header is off the screen (a short window scrolled) or absent (Home, Settings): the ayanāṃśa and the profile outlast the vault state and the versions', () => {
    const order = dropOrder({ profile: false, ayanamsa: false })
    expect(order).toEqual(['nodes', 'houses', 'dasha', 'store', 'versions', 'ayanamsa', 'profile'])
    expect(order.indexOf('ayanamsa')).toBeGreaterThan(order.indexOf('store'))
    expect(order.indexOf('ayanamsa')).toBeGreaterThan(order.indexOf('versions'))
  })

  it('a `bare` row (the ayanāṃśa chip its name, the calculation chip its icon) says neither: the bar keeps the ayanāṃśa’s value past the vault state and the versions', () => {
    // ChartHeader reports a chip that draws the name but not the value as not saying the ayanāṃśa (`ayValue`), so a bare
    // row is this case, the same as a header scrolled away.
    expect(dropOrder({ profile: false, ayanamsa: false }).slice(-2)).toEqual(['ayanamsa', 'profile'])
  })

  it('lists every item once; what the header does not say of the profile and the ayanāṃśa last, the versions just before them', () => {
    for (const profile of [true, false])
      for (const ayanamsa of [true, false]) {
        const order = dropOrder({ profile, ayanamsa })
        expect([...order].sort()).toEqual([...STATUS_ITEMS].sort())
        const kept = (['ayanamsa', 'profile'] as const).filter((k) => !{ profile, ayanamsa }[k])
        expect(order.slice(order.length - kept.length)).toEqual(kept)
        expect(order[order.length - kept.length - 1]).toBe('versions')
        if (profile) expect(order[0]).toBe('profile')
        else if (ayanamsa) expect(order[0]).toBe('ayanamsa')
      }
  })
})
