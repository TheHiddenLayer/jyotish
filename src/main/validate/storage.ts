/** Chart-library payloads: saved charts, vault actions, export and import (plan E1). W1 owner E1. */
import type { ImportLibraryRequest, SaveChartRequest, VaultActionRequest } from '@shared/api'
import type { ChartFingerprint, ExportLibraryRequest, JdConversion, SavedChartFile, VaultAction } from '@shared/types'
import { VIMSHOTTARI_ORDER } from '@shared/constants'
import { fail, int, list, num, oneOf, optional, record, str } from './core'
import { calcSettings, chartInput, OFFSET_SOURCES } from './engine'

/** Chart ids are UUID v4 (crypto.randomUUID); the pattern also rules out path traversal in file names. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

export function chartId(v: unknown, path = 'id'): string {
  if (typeof v !== 'string' || !UUID_RE.test(v)) fail(path, 'expected a chart id (lower-case UUID v4)')
  return v
}

const JD_CONVERSIONS: readonly JdConversion[] = ['utcToJd', 'julday']

/** astro-core §4.1 step 5: the resolution recorded with a saved chart. */
export function savedResolution(v: unknown, path = 'resolved'): SavedChartFile['resolved'] {
  const r = record(v, path)
  const zone = r['zone'] === null ? null : str(r['zone'], `${path}.zone`, 64)
  return {
    zone,
    offsetMinutes: num(r['offsetMinutes'], `${path}.offsetMinutes`, -24 * 60, 24 * 60),
    offsetSource: oneOf(r['offsetSource'], `${path}.offsetSource`, OFFSET_SOURCES),
    tzdataVersion: str(r['tzdataVersion'], `${path}.tzdataVersion`, 64),
    jdUt: num(r['jdUt'], `${path}.jdUt`, 0, 1e8),
    jdTt: num(r['jdTt'], `${path}.jdTt`, 0, 1e8),
    deltaTSeconds: num(r['deltaTSeconds'], `${path}.deltaTSeconds`, -1e6, 1e6),
    jdConversion: oneOf(r['jdConversion'], `${path}.jdConversion`, JD_CONVERSIONS),
  }
}

/** Plan E17 item 6: the results recorded with a saved chart. */
export function chartFingerprint(v: unknown, path = 'fingerprint'): ChartFingerprint {
  const r = record(v, path)
  const vim = record(r['vimshottariAtBirth'], `${path}.vimshottariAtBirth`)
  return {
    lagnaSign: int(r['lagnaSign'], `${path}.lagnaSign`, 0, 11),
    d9LagnaSign: int(r['d9LagnaSign'], `${path}.d9LagnaSign`, 0, 11),
    moonNakshatra: int(r['moonNakshatra'], `${path}.moonNakshatra`, 0, 26),
    moonPada: int(r['moonPada'], `${path}.moonPada`, 1, 4),
    vimshottariAtBirth: {
      md: oneOf(vim['md'], `${path}.vimshottariAtBirth.md`, VIMSHOTTARI_ORDER),
      ad: oneOf(vim['ad'], `${path}.vimshottariAtBirth.ad`, VIMSHOTTARI_ORDER),
    },
    mdBoundaries: list(r['mdBoundaries'], `${path}.mdBoundaries`, 3, (x, p) => num(x, p, 0, 1e8)),
    appVersion: str(r['appVersion'], `${path}.appVersion`, 40),
    sweVersion: str(r['sweVersion'], `${path}.sweVersion`, 40),
    tzdbVersion: str(r['tzdbVersion'], `${path}.tzdbVersion`, 40),
  }
}

/**
 * A `saveChart` request. It may carry the plan E17 fingerprint, which the store writes into the file; `SaveChartRequest`
 * (src/shared/api.ts, frozen) gains the field through INT.
 */
export type SaveChartPayload = SaveChartRequest & { fingerprint?: ChartFingerprint }

export function saveChartRequest(v: unknown): SaveChartPayload {
  const r = record(v, 'request')
  const out: SaveChartPayload = {
    input: chartInput(r['input']),
    resolved: savedResolution(r['resolved']),
    settings: calcSettings(r['settings']),
  }
  if (r['id'] !== undefined) out.id = chartId(r['id'], 'request.id')
  if (r['fingerprint'] !== undefined) out.fingerprint = chartFingerprint(r['fingerprint'], 'request.fingerprint')
  return out
}

const VAULT_ACTIONS: readonly VaultAction[] = ['retry', 'quit', 'newLibrary']

export function vaultActionRequest(v: unknown): VaultActionRequest {
  const r = record(v, 'request')
  return { action: oneOf(r['action'], 'request.action', VAULT_ACTIONS) }
}

function passphrase(r: Record<string, unknown>): string | undefined {
  return optional(r['passphrase'], (x) => str(x, 'request.passphrase', 1024))
}

export function exportLibraryRequest(v: unknown): ExportLibraryRequest {
  const pass = passphrase(record(v, 'request'))
  return pass === undefined ? {} : { passphrase: pass }
}

export function importLibraryRequest(v: unknown): ImportLibraryRequest {
  const pass = passphrase(record(v, 'request'))
  return pass === undefined ? {} : { passphrase: pass }
}
