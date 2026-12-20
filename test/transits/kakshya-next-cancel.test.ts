/**
 * AV1 cancellation by evaluation count (docs/spec/redesign/IR-AV.md §2.1 item 6, §11): the signal is read before the
 * search and at least once every `CANCEL_CHECK_EVALS` (1 000) ephemeris evaluations, and an abort ends the search at the
 * read that saw it, with no further evaluation and no partial result. Its own file: it wraps the ephemeris module's
 * `siderealPosition` to count the evaluations (every evaluation of the search is one call).
 */
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { AvContributor, CalcSettings } from '@shared/types'
import { kakshyaOf } from '@shared/astro/kakshya'
import { AV_CONTRIBUTORS } from '@engine/ashtakavarga'
import { siderealPosition } from '@engine/ephemeris'
import { nextKakshyaBinduFor } from '@engine/kakshyaNext'
import { placeGeo } from '@engine/math'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { CANCEL_CHECK_EVALS, TransitError, type CancelSignal } from '@engine/transits'
import { initEphe, settingsOf } from './helpers'

vi.mock('@engine/ephemeris', async (importOriginal) => {
  const mod = await importOriginal<typeof import('@engine/ephemeris')>()
  return { ...mod, siderealPosition: vi.fn(mod.siderealPosition) }
})

beforeAll(initEphe)

/** The bench chart's t₀ (Chennai 1980-03-15 06:45, §13) and its observer. */
const T0 = 2444313.552089
const CHENNAI = placeGeo({ lat: 13.08784, lon: 80.27847, elevation: 14 })
const GEO = DEFAULT_CALC_SETTINGS
const TOPO = settingsOf({ 'core.positions.topocentric': true })

const evaluations = (): number => vi.mocked(siderealPosition).mock.calls.length

/** A prastāra row whose only bindu is the kakṣyā half the zodiac ahead of Saturn at t₀: a search of about 15 years. */
function farRows(): { rows: Record<AvContributor, number[]>; sign: number } {
  const far = kakshyaOf(siderealPosition(T0, 'Sa', GEO, null).lon + 180)
  const rows = Object.fromEntries(AV_CONTRIBUTORS.map((c) => [c, new Array<number>(12).fill(0)])) as Record<AvContributor, number[]>
  ;(rows[far.lord] as number[])[far.sign] = 1
  return { rows, sign: far.sign }
}

/**
 * Saturn's search with a signal that aborts at its `abortAt`-th read (never when null): the evaluations made before
 * each read, the total, and the refusal code if the search threw.
 */
function run(settings: CalcSettings, abortAt: number | null): { reads: number[]; total: number; code: string | null; sign: number | null } {
  const { rows } = farRows()
  const geo = settings.core.positions.topocentric ? CHENNAI : null
  vi.mocked(siderealPosition).mockClear()
  const reads: number[] = []
  const signal: CancelSignal = {
    get aborted() {
      reads.push(evaluations())
      return reads.length === abortAt
    },
  }
  try {
    const r = nextKakshyaBinduFor('Sa', rows, T0, settings, geo, { signal })
    return { reads, total: evaluations(), code: null, sign: r.next?.sign ?? null }
  } catch (e) {
    if (!(e instanceof TransitError)) throw e
    expect(e.message).toBe('The next-bindu search was cancelled')
    return { reads, total: evaluations(), code: e.code, sign: null }
  }
}

describe('AV1 cancellation counted in ephemeris evaluations (IR-AV §2.1 item 6)', () => {
  it('CANCEL_CHECK_EVALS is the 1 000 of §2.1 item 6', () => {
    expect(CANCEL_CHECK_EVALS).toBe(1000)
  })

  it.each([
    ['geocentric', GEO],
    ['topocentric', TOPO],
  ] as const)('%s: a read before the first evaluation, then at most CANCEL_CHECK_EVALS evaluations between reads and after the last', (_label, settings) => {
    const { reads, total, code, sign } = run(settings, null)
    expect(code).toBeNull()
    expect(sign).toBe(farRows().sign)
    // the search is long enough to need several reads, so the cadence is measured, not assumed
    expect(total).toBeGreaterThan(4 * CANCEL_CHECK_EVALS)
    expect(reads[0]).toBe(0)
    for (let i = 1; i < reads.length; i++) expect((reads[i] as number) - (reads[i - 1] as number), `read ${i}`).toBeLessThanOrEqual(CANCEL_CHECK_EVALS)
    expect(total - (reads[reads.length - 1] as number)).toBeLessThanOrEqual(CANCEL_CHECK_EVALS)
  })

  it('geocentric: an abort seen at any read ends the search there, with no further evaluation and no result', () => {
    const full = run(GEO, null).reads
    expect(full.length).toBeGreaterThan(4)
    for (let k = 1; k <= full.length; k++) {
      const { reads, total, code } = run(GEO, k)
      expect(code, `abort at read ${k}`).toBe('CANCELLED')
      expect(reads, `abort at read ${k}`).toEqual(full.slice(0, k))
      expect(total, `abort at read ${k}`).toBe(full[k - 1])
    }
  })

  it('topocentric: an abort at the third read ends the search there, with no further evaluation', () => {
    const full = run(TOPO, null).reads
    const { reads, total, code } = run(TOPO, 3)
    expect(code).toBe('CANCELLED')
    expect(reads).toEqual(full.slice(0, 3))
    expect(total).toBe(full[2])
  })
})
