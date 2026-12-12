/**
 * Validation of every IPC request payload (the renderer is untrusted input). Each validator returns a fresh object
 * that holds only the known keys, or throws `ValidationError` (code INVALID_INPUT). Settings objects are validated
 * against the full engine schema (`assertCalcSettings` / merge functions throw SettingsError, INVALID_SETTINGS).
 * Pure: no Electron imports, so it is unit-tested directly (test/integration/main-validate.test.ts).
 *
 * One file per unit (plan C2): ./core (primitives), ./engine, ./storage, ./places, ./settings. This barrel is frozen;
 * a unit's package edits its own file.
 */
export * from './core'
export * from './engine'
export * from './places'
export * from './settings'
export * from './storage'
