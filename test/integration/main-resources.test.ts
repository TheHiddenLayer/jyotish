/** Resource directory resolution for dev and packaged layouts (src/main/resources.ts). */
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { findResourcesDir, resourceCandidates } from '../../src/main/resources'

describe('resources', () => {
  it('dev: <appPath>/resources (the real project directory passes)', () => {
    const c = resourceCandidates({ isPackaged: false, appPath: resolve('.'), resourcesPath: '/nope' })
    expect(findResourcesDir(c)).toBe(resolve('resources'))
  })
  it('packaged: extraResources layout first, then resourcesPath itself', () => {
    expect(resourceCandidates({ isPackaged: true, appPath: '/A/app.asar', resourcesPath: '/R' })).toEqual(['/R/resources', '/R', '/A/app.asar/resources'])
    const present = new Set(['/R/ephe/sepl_18.se1', '/R/ephe/semo_18.se1', '/R/ephe/seas_18.se1', '/R/geo/places.json'])
    expect(findResourcesDir(['/R/resources', '/R'], (p) => present.has(p))).toBe('/R')
  })
  it('missing files → error naming every path tried', () => {
    expect(() => findResourcesDir(['/x', '/y'], () => false)).toThrow(/\/x \| \/y/)
  })
})
