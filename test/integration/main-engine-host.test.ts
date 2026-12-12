/**
 * Engine host startup (src/main/engineHost.ts `startEngineHost`; plan C2 item 6): asynchronous, and the fatal startup
 * path of src/main/index.ts (error box, exit 1) is its rejection. Its own file, because it points the Swiss Ephemeris at
 * an unusable path first (vitest runs each file in its own process).
 */
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { EphemerisError, isEphemerisInitialised } from '@engine/index'
import { startEngineHost } from '../../src/main/engineHost'

const INPUT = {
  name: 'x',
  dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 },
  place: { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 494, tz: 'Asia/Kolkata' },
  timeMode: 'zone' as const,
}

describe('startEngineHost', () => {
  it('rejects with EPHEMERIS_FILE when the ephemeris files are missing (never a Moshier fallback)', async () => {
    for (const ephePath of ['/nonexistent/jyotish-ephe', mkdtempSync(join(tmpdir(), 'jy-no-ephe-'))]) {
      const started = startEngineHost({ ephePath, appVersion: 't' })
      expect(started).toBeInstanceOf(Promise)
      const err: unknown = await started.then(
        () => null,
        (e: unknown) => e,
      )
      expect(err).toBeInstanceOf(EphemerisError)
      expect((err as EphemerisError).code).toBe('EPHEMERIS_FILE')
      expect((err as Error).message).toContain(ephePath)
      expect(isEphemerisInitialised()).toBe(false)
    }
  })

  it('resolves with a working in-process host once the files are usable', async () => {
    const host = await startEngineHost({ ephePath: resolve('resources/ephe'), appVersion: '7.7.7' })
    expect(host.kind).toBe('in-process')
    expect(isEphemerisInitialised()).toBe(true)
    expect((await host.computeChart({ input: INPUT, settings: DEFAULT_CALC_SETTINGS })).meta.appVersion).toBe('7.7.7')
    await host.dispose()
  })
})
