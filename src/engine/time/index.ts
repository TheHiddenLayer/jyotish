/**
 * Civil local time → UT1 / TT (spec astro-core §4): the public surface of the time modules, unchanged from the
 * former src/engine/time.ts (plan C2 move-only split).
 * - ./civil   wall-clock validation, date range, UTC → JD (W1 owner E4c)
 * - ./zone    zone rules through the tz seam, self-consistent offsets, gaps (W1 owner E4a)
 * - ./lmt     IANA LMT line under `time.lmtPolicy` (W1 owner E4b)
 * - ./resolve resolveTime / requireResolved (W1 owner E4b)
 */
export { assertCivilDateInRange, TimeError, utcMsToJd, validateLocalDateTime, wallMs } from './civil'
export { ianaZone, resolveOffsets, tzdataVersion } from './zone'
export type { OffsetFn, Zone } from './zone'
export { civilNoonOffset, effectiveOffsetFn, hasLmtLine, isLmtEra } from './lmt'
export { requireResolved, resolveTime } from './resolve'
