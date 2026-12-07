/**
 * Regression (review finding "Kendradi bala under houseBasis = bhava follows the Bhava-bala house system"). Spec
 * strength §B1.4: the alternative `kendradi.houseBasis = "bhava"` is "the planet's Sripati bhava (B9.1)". The code
 * used `strength.bhavaBala.bhavaSystem` (whose equalFromLagna / wholeSign alternatives are for Bhava bala only), so
 * changing the Bhava-bala system changed Kendradi bala, Sthana bala and total Shadbala.
 */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { ChartInput } from '@shared/types'
import { SEVEN_PLANET_IDS } from '@shared/types'
import { computeChart, initEphemeris, mergeCalcSettings } from '@engine/index'

initEphemeris(resolve('resources/ephe'))

const DELHI = { name: 'Delhi', lat: 28.61, lon: 77.21, elevation: 0, tz: 'Asia/Kolkata' }
const at = (y: number, m: number, d: number, h: number): ChartInput => ({
  name: 'x',
  dateTime: { year: y, month: m, day: d, hour: h, minute: 0, second: 0 },
  place: DELHI,
  timeMode: 'zone',
})

describe('Kendradi bala, houseBasis = bhava, uses Sripati bhavas for every bhavaBala.bhavaSystem (strength §B1.4)', () => {
  for (const input of [at(1984, 7, 9, 21), at(1947, 8, 15, 0), at(2001, 1, 1, 5)]) {
    it(`${input.dateTime.year}-${input.dateTime.month}-${input.dateTime.day} ${input.dateTime.hour}h`, () => {
      const kendradi = (bhavaSystem: 'sripati' | 'equalFromLagna' | 'wholeSign') => {
        const s = mergeCalcSettings({ strength: { shadbala: { kendradi: { houseBasis: 'bhava' } }, bhavaBala: { bhavaSystem } } })
        const sb = computeChart(input, s).strength.shadbala
        if (sb === null) throw new Error('no shadbala')
        return SEVEN_PLANET_IDS.map((p) => sb[p].kendradi)
      }
      const sripati = kendradi('sripati')
      expect(kendradi('equalFromLagna')).toEqual(sripati)
      expect(kendradi('wholeSign')).toEqual(sripati)
    })
  }
})
