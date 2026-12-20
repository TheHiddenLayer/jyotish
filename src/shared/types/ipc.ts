/**
 * Shapes exchanged over IPC that belong to no single unit: the coalescing and prefetch fields of an engine request
 * (D35, R-R), chart-request options (D36, BT6) and the settings defaults-epoch notice (D21). Unit file: types/ipc (no W1
 * owner: frozen; IC added `CoalescedRequest.prefetch` and `ChartRequestOpts.trialOffsetMs`, docs/spec/redesign/IC.md).
 */

/**
 * Latest-wins coalescing of engine requests (D35; plan-fixes §3 RPC). Requests on one channel that share a
 * `coalesceKey` (1..COALESCE_KEY_MAX characters, src/shared/api.ts; e.g. "intake-offset" or "transit-scrub") supersede
 * each other: a superseded request that has not started is dropped and answered CANCELLED, and a superseded result is
 * never returned. Absent = never coalesced. The in-process engine host answers every request; plan E18's utility-process
 * hosts coalesce. Declared here rather than in api.ts so that the instrument requests (types/instruments.ts) and the
 * engine can extend it without importing `@shared/api`; api.ts re-exports it.
 */
export interface CoalescedRequest {
  coalesceKey?: string
  /**
   * R-R (IC §8): true when the instrument kit's idle prefetcher sends the request. Main then routes it to engine host B
   * (src/engine-host/protocol.ts `requestRole`), whatever its channel's role, so a prefetch never delays a request the
   * user waits for. Absent and false mean the same (the validator drops false). The engine never reads it.
   */
  prefetch?: boolean
}

/**
 * The largest birth-time uncertainty U in seconds (astro-core §1.4.2): 21 600 s (6 h), the bound of DA2's and JA2's
 * `uncertaintySec` (IC §6). The validator and JA2's engine entry (src/engine/karakaStability.ts) read it (IR-JA §13
 * item 10).
 */
export const UNCERTAINTY_SEC_MAX = 21_600

/**
 * The largest |`ChartRequestOpts.trialOffsetMs`| (IC §10.1): 21 600 000 ms (6 h), the largest birth-time uncertainty U
 * (astro-core §1.4.2), so every probe position of the Sandhi ladder (±W ≤ 2 h and ±U) is a valid trial.
 */
export const TRIAL_OFFSET_MAX_MS = 1000 * UNCERTAINTY_SEC_MAX

/**
 * The widest ladder window W in seconds (IC §6): ±2 h, the bound of BT1's and JA1's `windowSec` and of `wallAt`'s
 * offsets (±1000·W ms). The validator and BT1's engine entry (src/engine/sensitivityWindow.ts) read it (IR-BT §14
 * item 11).
 */
export const LADDER_WINDOW_SEC_MAX = 7_200

/** Options of a chart computation request (D36). */
export interface ChartRequestOpts {
  /**
   * Compute birth-time stability windows (plan E12). Default true for the natal chart; false for transit, scrub and
   * match sub-charts.
   */
  sensitivity?: boolean
  /**
   * BT6 (IC §10): the trial chart, computed at the recorded instant plus this many milliseconds with every other input
   * unchanged; `ChartResult.meta.trialOffsetMs` echoes it. An integer with |Δ| ≤ TRIAL_OFFSET_MAX_MS (−0 reads as 0),
   * valid only with `sensitivity: false` given explicitly and a known birth time; anything else is INVALID_INPUT.
   * Absent: the recorded chart. A trial chart is a computation only, never saved.
   */
  trialOffsetMs?: number
}

/** A settings leaf value as stored in settings.json. */
export type SettingLeafValue = string | number | boolean | null | (string | number)[]

/** One recorded default change of a settings key (src/shared/settings/<unit>.ts `DEFAULT_CHANGES`). */
export interface DefaultChangeStep {
  /** Defaults epoch that introduced the change (settings.json `defaultsEpoch`, D21). */
  epoch: number
  from: SettingLeafValue
  to: SettingLeafValue
  /** Why the default changed, in one sentence a user can read. */
  rationale: string
  /** Spec section or decision id, e.g. "plan D5; panchanga §12". */
  source: string
}

/**
 * A default that changed since the user's settings were written while their stored value still equals the old
 * default (D21). The notice offers: adopt all, keep current, or review in Settings. Nothing changes until the user
 * adopts it.
 */
export interface PendingDefaultChange {
  /** `<scope>.<key>`, e.g. "calc.panchanga.calendarAyanamsa"; the id `acceptDefaultChanges` takes. */
  id: string
  scope: 'calc' | 'display'
  /** Dotted settings path inside the scope, e.g. "panchanga.calendarAyanamsa". */
  key: string
  /** The user's current (old default) value. */
  from: SettingLeafValue
  /** The value adopting would set (the current default). */
  to: SettingLeafValue
  /** The default changes that lead from `from` to `to`, oldest first. */
  steps: DefaultChangeStep[]
}
