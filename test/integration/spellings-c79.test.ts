/**
 * SCOPE ruling C79 (ruling 14, spellings): `Sāṛhe Sātī` (साढ़े साती), one form app-wide. ढ़ is ṛh (ISO 15919); the
 * form with ḍ drops both the flap and the aspiration, and the plain-ASCII pair drops every mark. Visible strings and
 * code comments change together, so this guard reads whole files, comments included: the sources (`src/`), the specs
 * (`docs/spec/`), the plans (`docs/plan/`, the three earlier plans written before C79 aside), the test sources
 * (`test/`, the data fixtures aside) and the oracle (`oracle/`). Code names (`sadeSati`, `transits.sadeSati.basis`,
 * `SADE_SATI_HOUSES`) are not words and are not read as the pair.
 *
 * The only exceptions are quoted third-party titles, the ruling and the one test that name the old form to reject
 * it, and the palette's search alias (the form people type; matched, never shown). Each is listed with its file and
 * its exact text, and an entry that no longer occurs fails too, so the list cannot go stale.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = join(__dirname, '../..')
const SELF = 'test/integration/spellings-c79.test.ts'

/** The old forms: ḍ (with or without h) for ṛh, and the ASCII or macron-only pair as two words. */
const OLD: readonly RegExp[] = [/S[āa]ḍh?e/giu, /(?<!\p{L})S[āa]de[\s-]+S[āa]t[īi]/giu]

/** The exceptions of the header, each with its reason. */
const ALLOW: readonly { file: string; text: string; why: string }[] = [
  { file: 'docs/spec/transits.md', text: 'AstroSage Sade Sati tables', why: 'source AS-SS, the publisher’s title' },
  { file: 'docs/spec/transits.md', text: 'Wikipedia, "Sade Sati"', why: 'source WP-SS, the article’s title' },
  { file: 'docs/spec/redesign/IR-SKY.md', text: 'AstroSage Sade Sati table for Pisces', why: 'source AS-SS, the publisher’s title' },
  { file: 'oracle/tests/test_series.py', text: "AstroSage's Sade Sati rows", why: 'source AS-SS, the publisher’s title (module docstring and V-GO6 docstring)' },
  { file: 'test/ui/saturnCycle.test.ts', text: 'never Sāḍe, which drops the flap and the aspiration', why: 'the C79 test names the old form to reject it' },
  { file: 'docs/plan/SCOPE.md', text: '`Sāḍe` drops both the flap and the aspiration', why: 'ruling C79 names the old form to reject it' },
  { file: 'src/renderer/src/shell/viewRegistry.ts', text: "'sade sati'", why: 'a palette search alias, the form people type; matched, never shown' },
]

/** The directories read, and the files in them: text sources only (no data fixtures, caches or fonts). */
const SCAN: readonly { dir: string; ext: readonly string[]; skip?: readonly string[] }[] = [
  { dir: 'src', ext: ['.ts', '.tsx', '.mjs', '.css', '.html', '.json'] },
  { dir: 'docs/spec', ext: ['.md'] },
  // the earlier plans, written before C79 and kept as written: the engine fix plan, the merged plan, the instruments vision
  { dir: 'docs/plan', ext: ['.md'], skip: ['docs/plan/plan-fixes.md', 'docs/plan/plan-final.md', 'docs/plan/INSTRUMENTS-VISION.md'] },
  { dir: 'test', ext: ['.ts', '.tsx', '.mjs'], skip: ['test/fixtures'] },
  { dir: 'oracle', ext: ['.py'] },
  { dir: 'oracle/variants', ext: ['.json'] },
]

function files(dir: string, ext: readonly string[], skip: readonly string[]): string[] {
  const out: string[] = []
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const rel = `${dir}/${e.name}`
    if (skip.includes(rel) || e.name === 'node_modules' || e.name === '__pycache__' || e.name.startsWith('.')) continue
    if (e.isDirectory()) out.push(...files(rel, ext, skip))
    else if (ext.includes(extname(e.name))) out.push(rel)
  }
  return out
}

/** Every old form in `text` that no entry of `allow` covers, as `line “form”: text of the line`. */
function hits(text: string, allow: readonly string[]): string[] {
  const covered: [number, number][] = []
  for (const a of allow) for (let j = text.indexOf(a); j >= 0; j = text.indexOf(a, j + 1)) covered.push([j, j + a.length])
  const out: string[] = []
  for (const re of OLD) {
    for (const m of text.matchAll(re)) {
      const i = m.index
      if (covered.some(([a, b]) => a <= i && i + m[0].length <= b)) continue
      const line = text.slice(0, i).split('\n').length
      out.push(`${line} “${m[0]}”: ${text.split('\n')[line - 1]?.trim().slice(0, 140) ?? ''}`)
    }
  }
  return out
}

describe('SCOPE C79: Sāṛhe Sātī, one form app-wide', () => {
  it('the matcher finds both old forms and passes the ruled one and the code names (negative control)', () => {
    const old = ['Sāḍe Sātī', 'Sāḍhe Sātī', 'Sade Sati', 'sade sati', 'Sade-Sati', 'Sāde Sātī']
    for (const s of old) expect(hits(`x ${s} y`, []), s).toHaveLength(1)
    for (const s of ['Sāṛhe Sātī', 'साढ़े साती', 'sadeSati', 'transits.sadeSati.basis', 'SADE_SATI_HOUSES', 'sade_sati']) {
      expect(hits(`x ${s} y`, []), s).toEqual([])
    }
    expect(hits('AstroSage Sade Sati tables', ['AstroSage Sade Sati tables'])).toEqual([])
  })

  it('no old form in the sources, specs, test sources or oracle outside the listed titles', () => {
    const bad: string[] = []
    const seen = new Set<string>()
    let n = 0
    for (const s of SCAN) {
      for (const f of files(s.dir, s.ext, s.skip ?? [])) {
        if (f === SELF) continue
        n++
        const text = readFileSync(join(ROOT, f), 'utf8')
        const allow = ALLOW.filter((a) => a.file === f)
        for (const a of allow) if (text.includes(a.text)) seen.add(`${a.file}: ${a.text}`)
        for (const h of hits(text, allow.map((a) => a.text))) bad.push(`${f}:${h}`)
      }
    }
    expect(n, 'files read').toBeGreaterThan(800)
    expect(bad).toEqual([])
    expect(ALLOW.map((a) => `${a.file}: ${a.text}`).filter((a) => !seen.has(a)), 'allowlist entries that no longer occur').toEqual([])
  })
})
