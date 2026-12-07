// Encryption at rest for chart files (src/main/storage.ts header). The app passes Electron safeStorage (Keychain key);
// here a deterministic AES-256-GCM fake stands in for it.
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { SaveChartRequest } from '@shared/api'
import { DEFAULT_CALC_SETTINGS } from '@engine/settings'
import { ChartStore, type ChartCipher } from '../../src/main/storage'

const REQ: SaveChartRequest = {
  input: {
    name: 'Secret Person',
    dateTime: { year: 1990, month: 5, day: 14, hour: 10, minute: 30, second: 0 },
    place: { name: 'Ujjain', lat: 23.18, lon: 75.78, elevation: 494, tz: 'Asia/Kolkata' },
    timeMode: 'zone',
  },
  resolved: { zone: 'Asia/Kolkata', offsetMinutes: 330, offsetSource: 'iana', tzdataVersion: '2026a', jdUt: 2448025.7, jdTt: 2448025.70066, deltaTSeconds: 57, jdConversion: 'utcToJd' },
  settings: DEFAULT_CALC_SETTINGS,
}

function fakeCipher(key = randomBytes(32)): ChartCipher {
  return {
    alg: 'test-aes-gcm',
    async encrypt(plain) {
      const iv = randomBytes(12)
      const c = createCipheriv('aes-256-gcm', key, iv)
      const body = Buffer.concat([c.update(plain, 'utf8'), c.final()])
      return Buffer.concat([iv, c.getAuthTag(), body])
    },
    async decrypt(data) {
      const d = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12))
      d.setAuthTag(data.subarray(12, 28))
      return Buffer.concat([d.update(data.subarray(28)), d.final()]).toString('utf8')
    },
  }
}

function store(dir: string, cipher?: ChartCipher, warnings: string[] = []): ChartStore {
  return new ChartStore(dir, { appVersion: '9.9.9', remove: async () => undefined, warn: (m) => warnings.push(m), ...(cipher ? { cipher } : {}) })
}

const tmp = (): string => mkdtempSync(join(tmpdir(), 'jy-enc-'))

describe('ChartStore encryption at rest', () => {
  it('writes an envelope with no personal data in clear text, and round-trips', async () => {
    const dir = tmp()
    const s = store(dir, fakeCipher())
    const saved = await s.save(REQ)
    const text = readFileSync(join(dir, `${saved.id}.json`), 'utf8')
    expect(JSON.parse(text)).toMatchObject({ jyotishEncrypted: 1, alg: 'test-aes-gcm' })
    for (const leak of ['Secret Person', 'Ujjain', 'Asia/Kolkata', '1990']) expect(text).not.toContain(leak)
    expect(await s.load(saved.id)).toEqual(saved)
    expect((await s.list()).map((c) => c.name)).toEqual(['Secret Person'])
  })

  it('migrates existing plaintext charts to encrypted on list, keeping their content', async () => {
    const dir = tmp()
    const plain = await store(dir).save(REQ)
    expect(readFileSync(join(dir, `${plain.id}.json`), 'utf8')).toContain('Secret Person')
    const s = store(dir, fakeCipher())
    expect((await s.list()).map((c) => c.id)).toEqual([plain.id])
    const after = readFileSync(join(dir, `${plain.id}.json`), 'utf8')
    expect(after).not.toContain('Secret Person')
    expect(await s.load(plain.id)).toEqual(plain)
    expect(readdirSync(dir)).toEqual([`${plain.id}.json`]) // no temp or plaintext copies left behind
  })

  it('an encrypted chart cannot be read without the key, or with a different key', async () => {
    const dir = tmp()
    const saved = await store(dir, fakeCipher()).save(REQ)
    const warnings: string[] = []
    await expect(store(dir).load(saved.id)).rejects.toThrow(/encrypted/)
    await expect(store(dir, fakeCipher(), warnings).load(saved.id)).rejects.toThrow(/cannot be decrypted/)
    expect(await store(dir, fakeCipher(), warnings).list()).toEqual([]) // skipped with a warning, not a crash
    expect(warnings.some((w) => w.includes('cannot be decrypted'))).toBe(true)
  })

  it('rejects a malformed envelope', async () => {
    const dir = tmp()
    const id = '00000000-0000-4000-8000-000000000000'
    writeFileSync(join(dir, `${id}.json`), JSON.stringify({ jyotishEncrypted: 1, alg: 'x', data: 42 }))
    await expect(store(dir, fakeCipher()).load(id)).rejects.toThrow(/malformed/)
  })
})
