/**
 * The two ephemeris rows of docs/spec/redesign/IR-SKY.md §3.1, for both channels (§7.1 item 5): an SE error is
 * EPHEMERIS_ERROR, and a result without SEFLG_SWIEPH (the Moshier fallback) is EPHEMERIS_FILE (astro-core §1.3). The
 * cases point SE at a directory without the files, then at one whose files are empty, through sweph itself. vitest runs
 * each test file in its own process (pool 'forks'), so no other file sees the changed path, and the last step restores it.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { set_ephe_path } from 'sweph'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { ChartInput, Place } from '@shared/types'
import { initEphemeris, siderealPosition } from '@engine/ephemeris'
import { sunMoonSeries, transitSeries } from '@engine/series'
import { settingsOf } from '../transits/helpers'

const EPHE = resolve('resources/ephe')
const DIR = mkdtempSync(join(tmpdir(), 'irsky-ephe-'))
const NO_FILES = join(DIR, 'none')
const EMPTY_FILES = join(DIR, 'empty')

const DELHI: Place = { name: 'New Delhi', lat: 28.6139, lon: 77.209, elevation: 216, tz: 'Asia/Kolkata' }
const INPUT: ChartInput = {
  name: 'Series test chart',
  dateTime: { year: 1990, month: 6, day: 15, hour: 9, minute: 30, second: 0 },
  place: DELHI,
  timeMode: 'zone',
}
const S = 2460676.5
const go4 = () => transitSeries({ input: INPUT, settings: settingsOf({}), bodies: ['Ma'], startJdUt: S, endJdUt: S + 3 })
const pa1 = () => sunMoonSeries({ place: DELHI, settings: settingsOf({}), startJdUt: S, endJdUt: S + 1 })
const codeOf = (f: () => unknown): string => {
  try {
    f()
  } catch (e) {
    return (e as { code?: string }).code ?? `no code: ${String(e)}`
  }
  return 'no error'
}

beforeAll(() => {
  initEphemeris(EPHE)
  for (const d of [NO_FILES, EMPTY_FILES]) mkdirSync(d)
})
afterAll(() => {
  set_ephe_path(EPHE)
  rmSync(DIR, { recursive: true, force: true })
})

describe('GO4 and PA1: the ephemeris rows of IR-SKY §3.1', () => {
  it('with the files: both channels answer', () => {
    expect([codeOf(go4), codeOf(pa1)]).toEqual(['no error', 'no error'])
  })

  it('no files: SE falls back to Moshier, and both channels refuse with EPHEMERIS_FILE', () => {
    set_ephe_path(NO_FILES)
    expect(codeOf(() => siderealPosition(S + 0.5, 'Ma', settingsOf({}), null)), 'the chart’s position function').toBe('EPHEMERIS_FILE')
    expect([codeOf(go4), codeOf(pa1)]).toEqual(['EPHEMERIS_FILE', 'EPHEMERIS_FILE'])
  })

  it('empty files: SE returns an error, and both channels refuse with EPHEMERIS_ERROR', () => {
    writeFileSync(join(EMPTY_FILES, 'sepl_18.se1'), '')
    writeFileSync(join(EMPTY_FILES, 'semo_18.se1'), '')
    set_ephe_path(EMPTY_FILES)
    expect(codeOf(() => siderealPosition(S + 0.5, 'Ma', settingsOf({}), null)), 'the chart’s position function').toBe('EPHEMERIS_ERROR')
    expect([codeOf(go4), codeOf(pa1)]).toEqual(['EPHEMERIS_ERROR', 'EPHEMERIS_ERROR'])
  })

  it('the files again: both channels answer as before', () => {
    set_ephe_path(EPHE)
    expect([codeOf(go4), codeOf(pa1)]).toEqual(['no error', 'no error'])
  })
})
