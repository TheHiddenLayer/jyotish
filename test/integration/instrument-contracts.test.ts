/**
 * The instrument contracts (docs/spec/redesign/IC.md §17): the eighteen channels of §3, declared end to end, each
 * filled by its IR package.
 *
 * - Each channel, given a valid request, answers `ok: true` with its engine entry's value for that request through
 *   `createHandlers`, with the in-process host and with the utility hosts (§7.1), and `CHANNEL_HANDLERS` returns that
 *   value: every IR package has landed (IR-SKY R11, IR-PA R6, IR-PA3 R6, IR-GO R3, IR-SU 10, IR-DA §12 item 1,
 *   IR-BT §14 item 1, IR-JA item 4, IR-AV item 4). The browser-preview mock answers NOT_IMPLEMENTED with its preview
 *   message (§7.3).
 * - Each validation rule of §6, broken once, is INVALID_INPUT naming its path (INVALID_SETTINGS naming the settings
 *   key, no request path, for a bad `settings`, on every channel that takes one); unknown keys are dropped; a list
 *   with a hole fails at the hole, after V8's structured clone as over IPC; `prefetch` is kept when true and dropped
 *   when false, on the shipped requests too; `LADDER_WINDOW_SEC_MAX` bounds BT1's and JA1's `windowSec` and `wallAt`,
 *   and `UNCERTAINTY_SEC_MAX` DA2's and JA2's `uncertaintySec`.
 * - `IPC`, the preload, the bridge, the mock, `ENGINE_CHANNELS`, `CHANNEL_ROLE`, `CHANNEL_HANDLERS` and `EngineHost`
 *   each cover the eighteen names; `requestRole` sends a prefetch to host B, and so do the real host links of
 *   `startUtilityEngineHost` (§8).
 * - BT6 through IPC, with either host: the trial chart's meta echoes Δ at the trial instant (§10.4).
 * - `ChartResult.bhavesha` is present from IR-OV (IR-OV §4.1); `UnknownTimeResult.vimshopakaDayRange` has VA2's §5.4
 *   type and is present for every scheme on an unknown-time chart from IR-BT (IR-BT §6.1), and a known-time chart has
 *   no `unknownTime`; the mock refuses a trial chart (§7.3), and its chart carries `bhavesha` by the engine's rule
 *   (`bhaveshaFrom` on the mock's own signs, IR-OV §4.1's reference and withholding included).
 */
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { deserialize, serialize } from 'node:v8'
import { afterAll, beforeAll, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { IPC, type Result } from '@shared/api'
import { LADDER_WINDOW_SEC_MAX, PLANET_IDS, TRIAL_OFFSET_MAX_MS, UNCERTAINTY_SEC_MAX, type ChartInput, type ChartResult, type PlanetId, type UnknownTimeResult, type VimshopakaDayRange, type VimshopakaScheme } from '@shared/types'
import { JD_UT_MAX, JD_UT_MIN } from '@shared/constants'
import {
  advancementRange,
  bhavaLinks,
  calendarYear,
  computeChart,
  dashaBoundaryEnvelope,
  DEFAULT_CALC_SETTINGS,
  doubleTransitSpans,
  expandDashaWindow,
  gocaraAspectSpans,
  initEphemeris,
  karakaDay,
  karakaOrderStability,
  nextKakshyaBindu,
  panchangaCycle,
  sensitivityWindow,
  sunMoonSeries,
  swissEphemerisVersion,
  synodicCycle,
  transitContacts,
  transitSeries,
  transitSignSpans,
  tzdataVersion,
  wallAt,
} from '@engine/index'
import { jdAtMs } from '@engine/sensitivity'
import { bhaveshaFrom } from '@engine/bhavesha'
import { CHANNEL_HANDLERS, NEVER_ABORTED } from '../../src/engine-host/channels'
import { engineHostOf } from '../../src/engine-host/hostApi'
import { CHANNEL_ROLE, ENGINE_CHANNELS, requestRole, type EngineChannel, type HostRole } from '../../src/engine-host/protocol'
import { startUtilityEngineHost, type EngineHost } from '../../src/main/engineHost'
import { createHandlers, invokeHandler, type HandlerDeps } from '../../src/main/handlers'
import { PlaceIndex } from '../../src/main/places'
import { ChartStore, SettingsStore } from '../../src/main/storage'
import * as V from '../../src/main/validate'
import { createMockApi } from '../../src/renderer/src/mock/mockApi'
import { inlineExecutor, memoryFork, removeTempDirs, tempDir } from './engine-host-harness'

const electron = vi.hoisted(() => ({ exposed: {} as Record<string, unknown>, invoked: [] as [string, unknown][] }))
vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: (key: string, api: unknown) => (electron.exposed[key] = api) },
  ipcRenderer: {
    invoke: (channel: string, arg: unknown) => {
      electron.invoked.push([channel, arg])
      return Promise.resolve({ ok: true, value: null })
    },
  },
}))

initEphemeris(resolve('resources/ephe'))
const dir = tempDir('instrument-contracts')
afterAll(removeTempDirs)

/** IC §3: each instrument channel and `<what>` of its browser-preview NOT_IMPLEMENTED message (§7.3). */
const WHAT = {
  transitSeries: 'The transit series',
  sunMoonSeries: 'The Sun–Moon series',
  panchangaCycle: 'The pañcāṅga cycle',
  calendarYear: 'The calendar year',
  transitSignSpans: 'The transit sign-span search',
  gocaraAspectSpans: 'The gocara aspect search',
  doubleTransitSpans: 'The double-transit search',
  transitContacts: 'The transit contact search',
  synodicCycle: 'The synodic cycle',
  bhavaLinks: 'The bhāva link table',
  dashaBoundaryEnvelope: 'The daśā boundary envelope',
  expandDashaWindow: 'Daśā window expansion',
  sensitivityWindow: 'The sensitivity window',
  wallAt: 'Wall-clock reading',
  karakaOrderStability: 'Kāraka order stability',
  advancementRange: 'The advancement range',
  karakaDay: 'The kāraka day',
  nextKakshyaBindu: 'The next-bindu search',
} as const
type Name = keyof typeof WHAT
const NAMES = Object.keys(WHAT) as Name[]

const PLACE = { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 494, tz: 'Asia/Kolkata' }
const INPUT: ChartInput = { name: 'x', dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 }, place: PLACE, timeMode: 'zone' }
const settings = DEFAULT_CALC_SETTINGS
const chart = { input: INPUT, settings }
const T0 = 2448025.75
const WINDOW = { startJdUt: T0, endJdUt: T0 + 365.25 }

/** A valid request of each channel (every field the validator knows, so its output equals the request). */
const REQUESTS: Record<Name, Record<string, unknown>> = {
  transitSeries: { ...chart, bodies: ['Sa', 'Ju'], ...WINDOW, elongation: true },
  sunMoonSeries: { place: PLACE, settings, ...WINDOW },
  panchangaCycle: { place: PLACE, settings, jdUt: T0 },
  calendarYear: { place: PLACE, settings, year: 1990 },
  transitSignSpans: { ...chart, bodies: ['Sa'], ...WINDOW },
  gocaraAspectSpans: { ...chart, body: 'Ju', targetSign: 3, ...WINDOW },
  doubleTransitSpans: { ...chart, x: 7, reference: 'lagna', variant: 'xOrLordSign', ...WINDOW },
  transitContacts: { ...chart, bodies: ['Sa', 'Ra'], natalPoints: ['As', 'Mo'], ...WINDOW },
  synodicCycle: { ...chart, body: 'Ma', jdUt: T0 },
  bhavaLinks: { ...chart, reference: 'moon' },
  dashaBoundaryEnvelope: { ...chart, system: 'vimshottari', uncertaintySec: 300, depth: 3, ...WINDOW },
  expandDashaWindow: { ...chart, system: 'yogini', ...WINDOW, depth: 5 },
  sensitivityWindow: { ...chart, windowSec: 3600 },
  wallAt: { ...chart, ms: [-7_200_000, 0, 7_200_000] },
  karakaOrderStability: { ...chart, windowSec: 7200 },
  advancementRange: { ...chart, uncertaintySec: 0 },
  karakaDay: { input: { ...INPUT, timeKnown: false }, settings },
  nextKakshyaBindu: { ...chart, body: 'Sa', jdUt: T0 },
}
const validator = (name: Name): ((v: unknown) => unknown) => (V as unknown as Record<string, (v: unknown) => unknown>)[`${name}Request`] as (v: unknown) => unknown

/** IC §3: the engine entry each channel calls with its request (src/engine-host/channels.ts). */
const ENGINE: Record<Name, (req: never) => unknown> = {
  transitSeries,
  sunMoonSeries,
  panchangaCycle,
  calendarYear,
  transitSignSpans,
  gocaraAspectSpans,
  doubleTransitSpans,
  transitContacts,
  synodicCycle,
  bhavaLinks,
  dashaBoundaryEnvelope,
  expandDashaWindow,
  sensitivityWindow,
  wallAt,
  karakaOrderStability,
  advancementRange,
  karakaDay,
  nextKakshyaBindu,
}
const engineValues = new Map<Name, unknown>()
/** The engine entry's value for `REQUESTS[n]`, called directly (once per channel: some entries take seconds). */
const engineValue = (n: Name): unknown => {
  if (!engineValues.has(n)) engineValues.set(n, (ENGINE[n] as (req: unknown) => unknown)(REQUESTS[n]))
  return engineValues.get(n)
}

const APP = '1.2.3'
const DEPS: HandlerDeps = {
  appVersion: APP,
  places: async () => new PlaceIndex([]),
  charts: new ChartStore(join(dir, 'charts'), { appVersion: APP, remove: async () => undefined, allowPlaintext: true }),
  settings: new SettingsStore(join(dir, 'settings.json')),
  appInfo: () => ({ appVersion: APP, sweVersion: 'x', tzdataVersion: 'y', electronVersion: 'z', nodeVersion: 'n', ephePath: 'p' }),
}
/** Main's handlers with the in-process host (no `engine`: the handlers import it, as under vitest in the app). */
const H = createHandlers(DEPS)
type Handlers = ReturnType<typeof createHandlers>
const callOn = async (h: Handlers, channel: keyof typeof IPC, arg: unknown): Promise<Result<unknown>> => (await invokeHandler(h[IPC[channel]], arg)) as Result<unknown>
const call = (name: Name, arg: unknown): Promise<Result<unknown>> => callOn(H, name, arg)

describe('the eighteen instrument channels (IC §3)', () => {
  it('IPC holds each name with the channel string jyotish:<name>', () => {
    for (const n of NAMES) expect(IPC[n], n).toBe(`jyotish:${n}`)
  })

  it.each(NAMES)('%s: the engine entry value through createHandlers and the in-process host', async (n) => {
    const answer = { ok: true, value: engineValue(n) }
    expect(await call(n, REQUESTS[n])).toStrictEqual(answer)
    // a prefetch is the same answer: the in-process host ignores `prefetch` (IC §8)
    expect(await call(n, { ...REQUESTS[n], prefetch: true, coalesceKey: 'k' })).toStrictEqual(answer)
  })

  it.each(NAMES)('%s: the browser-preview mock answers NOT_IMPLEMENTED with its preview message', async (n) => {
    const api = createMockApi() as unknown as Record<Name, (req: unknown) => Promise<Result<unknown>>>
    expect(await api[n](REQUESTS[n])).toEqual({ ok: false, error: { code: 'NOT_IMPLEMENTED', message: `${WHAT[n]} is not available in the browser preview` } })
  })

  it('ENGINE_CHANNELS, CHANNEL_ROLE (interactive), CHANNEL_HANDLERS (the engine entry value) and EngineHost cover each name', async () => {
    const calls: [string, unknown][] = []
    const host = engineHostOf('in-process', (channel, req) => (calls.push([channel, req]), Promise.reject(new Error('unused'))) as never, () => ({}) as never, async () => undefined)
    for (const n of NAMES) {
      expect(ENGINE_CHANNELS, n).toContain(n)
      expect(CHANNEL_ROLE[n], n).toBe('interactive')
      expect((CHANNEL_HANDLERS[n] as (req: unknown, ctx: unknown) => unknown)(REQUESTS[n], { appVersion: 'x', signal: NEVER_ABORTED }), n).toStrictEqual(engineValue(n))
      await expect((host as unknown as Record<Name, (req: unknown) => Promise<unknown>>)[n](REQUESTS[n])).rejects.toThrow('unused')
      expect(calls.at(-1), n).toEqual([n, REQUESTS[n]])
    }
    expect(Object.keys(CHANNEL_HANDLERS).sort()).toEqual([...ENGINE_CHANNELS].sort())
  })

  it('the preload maps each method to ipcRenderer.invoke(IPC.<name>, req)', async () => {
    await import('../../src/preload/index')
    const api = electron.exposed['jyotish'] as Record<string, (req: unknown) => Promise<unknown>>
    for (const n of NAMES) {
      const method = api[n]
      if (method === undefined) throw new Error(`the preload has no ${n}`)
      await method(REQUESTS[n])
      expect(electron.invoked.at(-1), n).toEqual([IPC[n], REQUESTS[n]])
    }
  })

  it('the bridge lists each method (bridge.ts METHODS; its DOM globals keep it out of this Node project)', () => {
    const src = readFileSync(resolve('src/renderer/src/bridge.ts'), 'utf8')
    const block = /const METHODS = \{([\s\S]*?)\} as const satisfies Record<keyof JyotishApi, true>/.exec(src)?.[1] ?? ''
    const listed = [...block.matchAll(/(\w+): true/g)].map((m) => m[1])
    expect(listed.sort()).toEqual(Object.keys(IPC).sort())
  })
})

describe('host routing: requestRole (IC §8)', () => {
  it.each([...ENGINE_CHANNELS])('%s: a prefetch goes to host B, everything else to the channel role', (ch: EngineChannel) => {
    expect(requestRole(ch, { prefetch: true })).toBe('background')
    for (const arg of [{}, { prefetch: false }, { prefetch: 'true' }, { prefetch: 1 }, null, undefined, 'prefetch'] as unknown[]) {
      expect(requestRole(ch, arg), JSON.stringify(arg)).toBe(CHANNEL_ROLE[ch])
    }
  })

  it('transitLedger stays the only background channel', () => {
    expect(ENGINE_CHANNELS.filter((c) => CHANNEL_ROLE[c] === 'background')).toEqual(['transitLedger'])
  })
})

describe('validation (IC §6)', () => {
  it.each(NAMES)('%s: a valid request passes whole; unknown keys are dropped', (n) => {
    const v = validator(n)
    expect(v(REQUESTS[n])).toEqual(REQUESTS[n])
    expect(v({ ...REQUESTS[n], extra: 1 })).toEqual(REQUESTS[n])
  })

  it.each(NAMES)('%s: coalesceKey and prefetch (true kept, false dropped)', (n) => {
    const v = validator(n)
    expect(v({ ...REQUESTS[n], coalesceKey: 'view-1', prefetch: true })).toEqual({ ...REQUESTS[n], coalesceKey: 'view-1', prefetch: true })
    expect(v({ ...REQUESTS[n], prefetch: false })).toEqual(REQUESTS[n])
    expect(() => v({ ...REQUESTS[n], prefetch: 'yes' })).toThrow(/request\.prefetch/)
    expect(() => v({ ...REQUESTS[n], coalesceKey: 'k'.repeat(65) })).toThrow(/request\.coalesceKey/)
  })

  it('the shipped coalesced requests take prefetch the same way', () => {
    const ledger = { ...chart, ...WINDOW }
    expect(V.transitLedgerRequest({ ...ledger, prefetch: true })).toEqual({ ...ledger, prefetch: true })
    expect(V.transitLedgerRequest({ ...ledger, prefetch: false })).toEqual(ledger)
    expect(V.computeChartRequest({ ...chart, prefetch: true })).toEqual({ ...chart, prefetch: true })
    expect(V.resolveTimeRequest({ ...chart, prefetch: true })).toEqual({ ...chart, prefetch: true })
    expect(() => V.computeChartRequest({ ...chart, prefetch: 1 })).toThrow(/request\.prefetch/)
  })

  it('INSTRUMENT_WINDOW_MAX_DAYS is 120 Julian years', () => {
    expect(V.INSTRUMENT_WINDOW_MAX_DAYS).toBe(120 * 365.25)
  })

  it('LADDER_WINDOW_SEC_MAX (7200 s) bounds BT1 and JA1 windowSec and the wallAt offsets: the bound passes, one more fails', () => {
    expect(LADDER_WINDOW_SEC_MAX).toBe(7200)
    for (const n of ['sensitivityWindow', 'karakaOrderStability'] as const) {
      expect(validator(n)({ ...REQUESTS[n], windowSec: LADDER_WINDOW_SEC_MAX }), n).toEqual({ ...REQUESTS[n], windowSec: LADDER_WINDOW_SEC_MAX })
      expect(() => validator(n)({ ...REQUESTS[n], windowSec: LADDER_WINDOW_SEC_MAX + 1 }), n).toThrow(/request\.windowSec/)
    }
    const edge = 1000 * LADDER_WINDOW_SEC_MAX
    expect(validator('wallAt')({ ...REQUESTS.wallAt, ms: [-edge, edge] })).toEqual({ ...REQUESTS.wallAt, ms: [-edge, edge] })
    expect(() => validator('wallAt')({ ...REQUESTS.wallAt, ms: [-edge - 1] })).toThrow(/request\.ms\[0\]/)
  })

  it('nextKakshyaBindu observer (IC §6, IR-AV §14 item 17): a valid place is passed on unchanged; null and absent pass none; a broken one names request.observer', () => {
    const base = REQUESTS.nextKakshyaBindu
    const chennai = { name: 'Chennai', lat: 13.08784, lon: 80.27847, elevation: 6, tz: 'Asia/Kolkata', countryCode: 'IN', admin1: 'Tamil Nadu', geonameId: 1264527 }
    expect(V.nextKakshyaBinduRequest({ ...base, observer: chennai })).toEqual({ ...base, observer: chennai })
    // a search hit's annotations are dropped as in every stored place (validate/places.ts `place`)
    expect(V.nextKakshyaBinduRequest({ ...base, observer: { ...chennai, country: 'India', population: 4_646_732 } })).toEqual({ ...base, observer: chennai })
    for (const observer of [null, undefined]) {
      const out = V.nextKakshyaBinduRequest({ ...base, observer })
      expect(out, String(observer)).toEqual(base)
      expect('observer' in out, String(observer)).toBe(false)
    }
  })

  it('UNCERTAINTY_SEC_MAX (21600 s) bounds DA2 and JA2 uncertaintySec: the bound passes, one more fails; the trial offset bound is 1000 times it', () => {
    expect(UNCERTAINTY_SEC_MAX).toBe(21_600)
    expect(TRIAL_OFFSET_MAX_MS).toBe(1000 * UNCERTAINTY_SEC_MAX)
    for (const n of ['dashaBoundaryEnvelope', 'advancementRange'] as const) {
      expect(validator(n)({ ...REQUESTS[n], uncertaintySec: UNCERTAINTY_SEC_MAX }), n).toEqual({ ...REQUESTS[n], uncertaintySec: UNCERTAINTY_SEC_MAX })
      expect(() => validator(n)({ ...REQUESTS[n], uncertaintySec: UNCERTAINTY_SEC_MAX + 1 }), n).toThrow(/request\.uncertaintySec/)
    }
  })

  /** [channel, broken field values, the path the error names]. */
  const BROKEN: [Name, Record<string, unknown>, RegExp][] = [
    // instants and windows
    ['panchangaCycle', { jdUt: JD_UT_MIN - 1 }, /request\.jdUt/],
    ['synodicCycle', { jdUt: JD_UT_MAX + 1 }, /request\.jdUt/],
    ['nextKakshyaBindu', { jdUt: Number.NaN }, /request\.jdUt/],
    ['transitSeries', { startJdUt: JD_UT_MIN - 1 }, /request\.startJdUt/],
    ['transitSeries', { endJdUt: '2448026' }, /request\.endJdUt/],
    ['sunMoonSeries', { endJdUt: T0 }, /request\.endJdUt: must be after startJdUt/],
    ['transitSignSpans', { endJdUt: T0 - 1 }, /request\.endJdUt: must be after startJdUt/],
    ['dashaBoundaryEnvelope', { endJdUt: T0 + 120 * 365.25 + 1 }, /request\.endJdUt: the window is longer than 120 years/],
    // bodies and body
    ['transitSeries', { bodies: [] }, /request\.bodies/],
    ['transitSignSpans', { bodies: ['Sa', 'Sa'] }, /request\.bodies/],
    ['transitContacts', { bodies: ['As'] }, /request\.bodies\[0\]/],
    ['transitSeries', { bodies: ['Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke', 'Su'] }, /request\.bodies/],
    ['synodicCycle', { body: 'As' }, /request\.body/],
    ['nextKakshyaBindu', { body: undefined }, /request\.body/],
    ['nextKakshyaBindu', { observer: { ...PLACE, lat: 91 } }, /request\.observer\.lat/],
    ['nextKakshyaBindu', { observer: 'Chennai' }, /request\.observer/],
    ['transitSeries', { elongation: 'yes' }, /request\.elongation/],
    // places and chart inputs
    ['sunMoonSeries', { place: undefined }, /request\.place/],
    ['bhavaLinks', { input: { ...INPUT, timeMode: 'sidereal' } }, /input\.timeMode/],
    // per-channel fields
    ['calendarYear', { year: 1799 }, /request\.year/],
    ['calendarYear', { year: 2399 }, /request\.year/],
    ['calendarYear', { year: 1990.5 }, /request\.year/],
    ['gocaraAspectSpans', { body: 'Ma' }, /request\.body/],
    ['gocaraAspectSpans', { targetSign: 12 }, /request\.targetSign/],
    ['gocaraAspectSpans', { targetSign: 1.5 }, /request\.targetSign/],
    ['doubleTransitSpans', { x: 0 }, /request\.x/],
    ['doubleTransitSpans', { x: 13 }, /request\.x/],
    ['doubleTransitSpans', { reference: 'sun' }, /request\.reference/],
    ['doubleTransitSpans', { variant: 'xOrLord' }, /request\.variant/],
    ['transitContacts', { natalPoints: [] }, /request\.natalPoints/],
    ['transitContacts', { natalPoints: ['As', 'As'] }, /request\.natalPoints/],
    ['transitContacts', { natalPoints: ['MC'] }, /request\.natalPoints\[0\]/],
    ['transitContacts', { natalPoints: ['As', 'Su', 'Mo', 'Ma', 'Me', 'Ju', 'Ve', 'Sa', 'Ra', 'Ke', 'As'] }, /request\.natalPoints/],
    ['bhavaLinks', { reference: 'sun' }, /request\.reference/],
    ['dashaBoundaryEnvelope', { system: 'kalachakra' }, /request\.system/],
    ['dashaBoundaryEnvelope', { uncertaintySec: 21_601 }, /request\.uncertaintySec/],
    ['dashaBoundaryEnvelope', { uncertaintySec: -1 }, /request\.uncertaintySec/],
    ['dashaBoundaryEnvelope', { depth: 4 }, /request\.depth/],
    ['expandDashaWindow', { system: 'kalachakra' }, /request\.system/],
    ['expandDashaWindow', { depth: 0 }, /request\.depth/],
    ['expandDashaWindow', { depth: 6 }, /request\.depth/],
    ['expandDashaWindow', { depth: 2.5 }, /request\.depth/],
    ['sensitivityWindow', { windowSec: 0 }, /request\.windowSec/],
    ['sensitivityWindow', { windowSec: 7201 }, /request\.windowSec/],
    ['karakaOrderStability', { windowSec: 0 }, /request\.windowSec/],
    ['karakaOrderStability', { windowSec: 1.5 }, /request\.windowSec/],
    ['wallAt', { ms: [] }, /request\.ms/],
    ['wallAt', { ms: Array.from({ length: 513 }, () => 0) }, /request\.ms/],
    ['wallAt', { ms: [7_200_001] }, /request\.ms\[0\]/],
    ['wallAt', { ms: [0, 0.5] }, /request\.ms\[1\]/],
    ['advancementRange', { uncertaintySec: 21_601 }, /request\.uncertaintySec/],
    ['advancementRange', { uncertaintySec: 0.5 }, /request\.uncertaintySec/],
    ['karakaDay', { input: INPUT }, /request\.input: karakaDay needs an unknown birth time/],
    ['karakaDay', { input: { ...INPUT, timeKnown: true } }, /request\.input: karakaDay needs an unknown birth time/],
  ]

  it.each(BROKEN.map(([n, fields, path]) => [n, JSON.stringify(fields, (_k, v: unknown) => (Array.isArray(v) && v.length > 12 ? `[${v.length} entries]` : v)), fields, path] as const))(
    '%s %s: INVALID_INPUT naming its path, also through the handler',
    async (n, _label, fields, path) => {
      const req = { ...REQUESTS[n], ...fields }
      let code: string | undefined
      try {
        validator(n)(req)
      } catch (e) {
        code = (e as { code?: string }).code
        expect((e as Error).message).toMatch(path)
      }
      expect(code).toBe('INVALID_INPUT')
      const r = await call(n, req)
      expect(r.ok ? null : r.error.code).toBe('INVALID_INPUT')
    },
  )

  /** A list with a hole at index `at` (and 'Sa' or 0 elsewhere), as it arrives over IPC: through V8's structured clone. */
  const sparse = (length: number, at: number, fill: unknown): unknown[] => {
    const a = new Array<unknown>(length)
    for (let i = 0; i < length; i++) if (i !== at) a[i] = fill
    const out = deserialize(serialize(a)) as unknown[]
    expect(at in out, 'the hole survives the structured clone').toBe(false)
    return out
  }
  const SPARSE: [Name, string, unknown[], RegExp][] = [
    ['transitSeries', 'bodies', sparse(2, 0, 'Sa'), /request\.bodies\[0\]: expected one of/],
    ['transitSignSpans', 'bodies', sparse(1, 0, 'Sa'), /request\.bodies\[0\]: expected one of/],
    ['transitContacts', 'bodies', sparse(2, 1, 'Sa'), /request\.bodies\[1\]: expected one of/],
    ['transitContacts', 'natalPoints', sparse(2, 0, 'As'), /request\.natalPoints\[0\]: expected one of/],
    ['wallAt', 'ms', sparse(3, 1, 0), /request\.ms\[1\]: expected a finite number/],
  ]

  it.each(SPARSE)('%s: a sparse %s is INVALID_INPUT at its hole, also through the handler', async (n, field, value, path) => {
    const req = deserialize(serialize({ ...REQUESTS[n], [field]: value })) as Record<string, unknown>
    expect(() => validator(n)(req)).toThrow(path)
    const r = await call(n, req)
    expect(r.ok ? null : r.error).toMatchObject({ code: 'INVALID_INPUT', message: expect.stringMatching(path) })
  })

  /** A `settings` broken once: wrong in type at the top, wrong in value deep down, and carrying a key it has no use for. */
  const core = (settings as unknown as { core: Record<string, unknown> }).core
  const ayanamsa = core['ayanamsa'] as Record<string, unknown>
  const BAD_SETTINGS: [string, unknown, string][] = [
    ['core not an object', { ...settings, core: 1 }, 'core'],
    ['an unknown ayanamsa mode', { ...settings, core: { ...core, ayanamsa: { ...ayanamsa, mode: 'NOT_A_MODE' } } }, 'core.ayanamsa.mode'],
    ['an unknown key', { ...settings, bogus: 1 }, 'bogus'],
    ['not an object', 7, '(root)'],
  ]
  it.each(NAMES.flatMap((n) => BAD_SETTINGS.map(([what, bad, key]) => [n, what, bad, key] as const)))(
    '%s, settings with %s: INVALID_SETTINGS naming the settings key and no request path, also through the handler',
    async (n, _what, bad, key) => {
      expect('settings' in REQUESTS[n], n).toBe(true)
      const req = { ...REQUESTS[n], settings: bad }
      let thrown: { code?: string; message?: string } | undefined
      try {
        validator(n)(req)
      } catch (e) {
        thrown = e as { code?: string; message?: string }
      }
      expect(thrown?.code).toBe('INVALID_SETTINGS')
      expect(thrown?.message).toMatch(/^Invalid settings: /)
      expect(thrown?.message).toContain(`${key}: `)
      expect(thrown?.message).not.toMatch(/request\./)
      const r = await call(n, req)
      expect(r.ok ? null : r.error).toMatchObject({ code: 'INVALID_SETTINGS', message: thrown?.message })
    },
  )

  it('no new validator tests timeKnown except karakaDay', () => {
    for (const n of NAMES) {
      const req = REQUESTS[n]
      if (!('input' in req) || n === 'karakaDay') continue
      expect(validator(n)({ ...req, input: { ...INPUT, timeKnown: false } }), n).toEqual({ ...req, input: { ...INPUT, timeKnown: false } })
    }
  })
})

describe('the chart seams of IC', () => {
  it('ChartResult.bhavesha is present from IR-OV (IR-OV §4.1)', () => {
    expect(computeChart(INPUT, settings).bhavesha?.reference).toBe('lagna')
  })

  it('UnknownTimeResult.vimshopakaDayRange has its §5.4 type, is present for every scheme on an unknown-time chart from IR-BT, and a known time has no unknownTime (IC §5; IR-BT §6.1)', () => {
    expectTypeOf<UnknownTimeResult['vimshopakaDayRange']>().toEqualTypeOf<Record<VimshopakaScheme, Partial<Record<PlanetId, VimshopakaDayRange>>> | undefined>()
    const unknown = computeChart({ ...INPUT, timeKnown: false }, settings).unknownTime
    expect(unknown).toBeDefined()
    expect(Object.keys(unknown?.vimshopakaDayRange ?? {}).sort()).toEqual(['dasavarga', 'saptavarga', 'shadvarga', 'shodasavarga'])
    expect('unknownTime' in computeChart(INPUT, settings)).toBe(false)
  })

  it('the mock chart carries bhavesha by the engine rule: from the Lagna, from the Candra lagna under an unknown time whose signs hold, withheld where one moves (IC §7.3; IR-OV §4.1)', async () => {
    const api = createMockApi()
    const kinds = new Set<string>()
    const unknown = { moon: 0, withheld: 0 }
    for (let k = 0; k < 60; k++) {
      // a day every 37 days from 1990-01-01 at 05:17 + k·41 min, so the Lagna and the slow grahas' signs vary
      const d = new Date(Date.UTC(1990, 0, 1 + 37 * k))
      const minutes = (317 + 41 * k) % 1440
      const input: ChartInput = { ...INPUT, dateTime: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: Math.floor(minutes / 60), minute: minutes % 60, second: 0 } }
      const known = await api.computeChart({ input, settings })
      if (!known.ok) throw new Error(known.error.message)
      expect(known.value.bhavesha, `known ${k}`).toStrictEqual(bhaveshaFrom('lagna', known.value.lagna.sign, known.value.bodies, new Set()))
      for (const t of known.value.bhavesha!.cycles.terminals) kinds.add(t.kind)
      const day = await api.computeChart({ input: { ...input, timeKnown: false }, settings })
      if (!day.ok) throw new Error(day.error.message)
      if (PLANET_IDS.some((p) => day.value.indeterminate?.includes(`bodies.${p}.sign`))) {
        expect('bhavesha' in day.value, `unknown ${k}`).toBe(false)
        unknown.withheld++
      } else {
        expect(day.value.bhavesha, `unknown ${k}`).toStrictEqual(bhaveshaFrom('moon', day.value.bodies.Mo.sign, day.value.bodies, new Set()))
        unknown.moon++
      }
    }
    // the sample reaches each kind of terminal and both unknown-time branches, so the equality has something to hold
    expect([...kinds].sort()).toEqual(['cycle', 'exchange', 'own'])
    expect(unknown.moon).toBeGreaterThan(0)
    expect(unknown.withheld).toBeGreaterThan(0)
  })

  it('the mock refuses a trial chart and never returns the recorded one (IC §7.3)', async () => {
    const api = createMockApi()
    expect(await api.computeChart({ input: INPUT, settings, opts: { sensitivity: false, trialOffsetMs: 0 } })).toEqual({
      ok: false,
      error: { code: 'NOT_IMPLEMENTED', message: 'A trial chart is not available in the browser preview' },
    })
  })
})

describe('through the utility hosts: the real links, supervisor and engine on in-memory processes (IC §7.1, §8, §10.4)', () => {
  const forks = memoryFork(async () => ({ executor: inlineExecutor(APP), versions: { sweVersion: swissEphemerisVersion(), tzdataVersion: tzdataVersion() } }))
  let utility: EngineHost
  let HU: Handlers
  beforeAll(async () => {
    // host B never exits idle here, so each request it got stays in one process's record
    utility = await startUtilityEngineHost({ fork: forks.fork, ephePath: resolve('resources/ephe'), appVersion: APP, idleExitMs: { background: null }, log: { info: () => undefined, error: () => undefined } })
    HU = createHandlers({ ...DEPS, engine: utility })
  })
  afterAll(async () => {
    await utility.dispose()
  })

  /** Every request main posted to the processes of `role`: its channel and whether it was a prefetch. */
  const postedTo = (role: HostRole): [string, boolean][] =>
    forks
      .of(role)
      .flatMap((p) => p.received)
      .flatMap((m) => (m.type === 'request' ? [[m.channel, (m.arg as { prefetch?: unknown }).prefetch === true] as [string, boolean]] : []))

  it.each(NAMES)('%s: the engine entry value through createHandlers on host A', async (n) => {
    expect(await callOn(HU, n, REQUESTS[n])).toStrictEqual({ ok: true, value: engineValue(n) })
  })

  it.each([['computeChart', { input: INPUT, settings }] as const, ...NAMES.map((n) => [n, REQUESTS[n]] as const)])(
    '%s: with prefetch: true it is posted to host B, without it to host A, and the answer is the same',
    async (channel, req) => {
      const a0 = postedTo('interactive').length
      const b0 = postedTo('background').length
      const plain = await callOn(HU, channel, req)
      expect(postedTo('interactive').slice(a0)).toEqual([[channel, false]])
      expect(postedTo('background').length).toBe(b0)
      const prefetch = await callOn(HU, channel, { ...req, prefetch: true, coalesceKey: `prefetch-${channel}` })
      expect(postedTo('background').slice(b0)).toEqual([[channel, true]])
      expect(postedTo('interactive').length).toBe(a0 + 1)
      expect(prefetch).toStrictEqual(plain)
    },
  )

  it('transitLedger goes to host B with or without prefetch', async () => {
    const b0 = postedTo('background').length
    const a0 = postedTo('interactive').length
    for (const prefetch of [false, true]) {
      const r = await callOn(HU, 'transitLedger', { input: INPUT, settings, startJdUt: T0, endJdUt: T0 + 30, ...(prefetch ? { prefetch } : {}) })
      expect(r.ok, String(prefetch)).toBe(true)
    }
    expect(postedTo('background').slice(b0)).toEqual([
      ['transitLedger', false],
      ['transitLedger', true],
    ])
    expect(postedTo('interactive').length).toBe(a0)
  })

  it.each([
    ['−1 ms', -1],
    ['−0', -0],
    ['0', 0],
    ['+1 h', 3_600_000],
  ] as const)('BT6 Δ = %s: with either host, meta echoes Δ, the chart stands at jdAtMs(R.jdUt, Δ), sensitivity is null', async (_label, delta) => {
    for (const [host, h] of [
      ['in-process', H],
      ['utility', HU],
    ] as const) {
      const recorded = await callOn(h, 'computeChart', { input: INPUT, settings, opts: { sensitivity: false } })
      const trial = await callOn(h, 'computeChart', { input: INPUT, settings, opts: { sensitivity: false, trialOffsetMs: delta } })
      if (!recorded.ok || !trial.ok) throw new Error(`${host}: ${JSON.stringify(recorded.ok ? trial : recorded)}`)
      const r = recorded.value as ChartResult
      const t = trial.value as ChartResult
      expect(Object.is(t.meta.trialOffsetMs, delta === 0 ? 0 : delta), host).toBe(true)
      expect('trialOffsetMs' in r.meta, host).toBe(false)
      expect(t.time.jdUt, host).toBe(jdAtMs(r.time.jdUt, delta))
      expect(t.time.utcIso, host).toBe(new Date(Date.parse(r.time.utcIso ?? '') + delta).toISOString())
      expect(t.sensitivity, host).toBeNull()
      expect(t.input, host).toEqual(r.input)
    }
  })

  it('BT6 without sensitivity: false is INVALID_INPUT before any host', async () => {
    const before = postedTo('interactive').length
    const r = await callOn(HU, 'computeChart', { input: INPUT, settings, opts: { trialOffsetMs: 1 } })
    expect(r).toEqual({ ok: false, error: expect.objectContaining({ code: 'INVALID_INPUT', message: 'request.opts.trialOffsetMs: a trial chart needs sensitivity: false' }) })
    expect(postedTo('interactive').length).toBe(before)
  })
})
