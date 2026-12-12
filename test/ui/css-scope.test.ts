/**
 * Stylesheet structure and lint (plan-final W0-U1a; DESIGN.md §1 I1, §7 "a stylesheet lint test for the font shorthand").
 *
 * - Every selector in styles/views/<v>.css is scoped under `.view-<v>`, and every view root carries its class, so a
 *   view's sheet can never restyle another view. At-rules that cannot be scoped are allowed only by the explicit list.
 * - index.css imports every sheet once, tokens first.
 * - Lint over every sheet: no `font` shorthand except `font: inherit` (it resets font-variant-numeric, I1); weights
 *   400/500/600 only; no colour literal outside tokens.css (every colour is a token); no network URL; the shared
 *   sheets U1 owns use no legacy `--c-*` alias.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = join(__dirname, '../../src/renderer/src')
const STYLES = join(SRC, 'styles')
const VIEWS = join(STYLES, 'views')

/** At-rules a view sheet may contain unscoped (their bodies hold no selectors of the page). */
const UNSCOPED_AT_RULES = ['@font-face', '@keyframes'] as const
/** Properties whose image is read for its alpha only (a fade or a knock-out), never painted in its colours. */
const MASK_PROPS: readonly string[] = ['mask', 'mask-image', '-webkit-mask', '-webkit-mask-image']
/**
 * The shared sheets U1 owns (plan-final §8), and the instrument kit's (INSTRUMENTS-PORT §4.10, added by IK); they must
 * not use the legacy aliases.
 */
const U1_SHEETS = ['index.css', 'tokens.css', 'base.css', 'shell.css', 'controls.css', 'tables.css', 'instruments.css'] as const

const read = (f: string): string => readFileSync(f, 'utf8')
const stripComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '')

interface Block {
  readonly head: string
  readonly body: string
  readonly line: number
}

/** Top-level blocks (`head { body }`) of a stylesheet; statements such as @import are skipped. */
function blocks(css: string): Block[] {
  const src = stripComments(css)
  const out: Block[] = []
  let i = 0
  while (i < src.length) {
    const open = src.indexOf('{', i)
    const semi = src.indexOf(';', i)
    if (open < 0) break
    if (semi >= 0 && semi < open) {
      i = semi + 1
      continue
    }
    let depth = 0
    let j = open
    for (; j < src.length; j++) {
      if (src[j] === '{') depth++
      else if (src[j] === '}' && --depth === 0) break
    }
    out.push({ head: src.slice(i, open).trim(), body: src.slice(open + 1, j), line: src.slice(0, open).split('\n').length })
    i = j + 1
  }
  return out
}

/**
 * The complex selectors of a selector list: split at its top-level commas only. A comma inside parentheses or brackets
 * belongs to one selector (`.view-x dd :is(.deva, [lang='hi'])`, `[data-k='a,b']`), so it never starts another.
 */
function selectorList(head: string): string[] {
  const out: string[] = []
  let depth = 0
  let quote: string | null = null
  let start = 0
  for (let i = 0; i < head.length; i++) {
    const c = head[i]!
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = null
    } else if (c === '"' || c === "'") quote = c
    else if (c === '(' || c === '[') depth++
    else if (c === ')' || c === ']') depth--
    else if (c === ',' && depth === 0) {
      out.push(head.slice(start, i))
      start = i + 1
    }
  }
  out.push(head.slice(start))
  return out.map((s) => s.trim().replace(/\s+/g, ' ')).filter(Boolean)
}

/** Every selector of a sheet with its enclosing at-rule, recursing into @media / @supports / @container / @layer. */
function selectors(css: string): { selector: string; within: string | null }[] {
  const out: { selector: string; within: string | null }[] = []
  const walk = (text: string, within: string | null): void => {
    for (const b of blocks(text)) {
      if (/^@(media|supports|container|layer)\b/.test(b.head)) walk(b.body, b.head)
      else if (b.head.startsWith('@')) out.push({ selector: b.head, within })
      else for (const s of selectorList(b.head)) out.push({ selector: s, within })
    }
  }
  walk(css, null)
  return out
}

function allSheets(dir: string = STYLES): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? allSheets(join(dir, e.name)) : e.name.endsWith('.css') ? [join(dir, e.name)] : []))
}

function allTsx(dir: string = SRC): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? allTsx(join(dir, e.name)) : e.name.endsWith('.tsx') ? [join(dir, e.name)] : []))
}

const viewSheets = readdirSync(VIEWS).filter((f) => f.endsWith('.css'))

describe('view sheets are scoped under their .view-* root', () => {
  it('a selector list splits at its top-level commas only (the parser the scope checks rely on)', () => {
    expect(selectorList(".view-a dd :is(.deva, [lang='hi']), .view-a  .b")).toEqual([".view-a dd :is(.deva, [lang='hi'])", '.view-a .b'])
    expect(selectorList(".view-a [data-k='x,y'], .c:not(.d, .e)")).toEqual([".view-a [data-k='x,y']", '.c:not(.d, .e)'])
    expect(selectors('.view-a .x, .y { color: red } @media (width > 1px) { .z, .view-a { top: 0 } }')).toEqual([
      { selector: '.view-a .x', within: null },
      { selector: '.y', within: null },
      { selector: '.z', within: '@media (width > 1px)' },
      { selector: '.view-a', within: '@media (width > 1px)' },
    ])
  })

  it('there is a sheet for every view of plan-final W0-U1a', () => {
    expect(viewSheets.map((f) => f.replace(/\.css$/, '')).sort()).toEqual(
      ['ashtakavarga', 'birthform', 'compare', 'dashas', 'jaimini', 'library', 'overview', 'panchanga', 'settings', 'strength', 'transits', 'vargas', 'yogas'].sort(),
    )
  })

  for (const f of viewSheets) {
    const v = f.replace(/\.css$/, '')
    it(`views/${f}: every selector starts with .view-${v}`, () => {
      const bad = selectors(read(join(VIEWS, f))).filter(({ selector }) => {
        if (selector.startsWith('@')) return !UNSCOPED_AT_RULES.some((a) => selector.startsWith(a))
        return !(selector === `.view-${v}` || selector.startsWith(`.view-${v} `) || selector.startsWith(`.view-${v}.`) || selector.startsWith(`.view-${v}:`) || selector.startsWith(`.view-${v}[`))
      })
      expect(bad.map((b) => `${b.within ? `${b.within} ` : ''}${b.selector}`)).toEqual([])
    })

    it(`views/${f}: some view root carries className "view-${v}"`, () => {
      const re = new RegExp(`className=\\{?[\`"'][^\`"']*\\bview-${v}\\b`)
      const hits = allTsx().filter((t) => re.test(read(t)))
      expect(hits.map((h) => relative(SRC, h)), `no element has class view-${v}`).not.toEqual([])
    })
  }
})

describe('styles/index.css', () => {
  const imports = [...stripComments(read(join(STYLES, 'index.css'))).matchAll(/@import\s+'([^']+)'\s*;/g)].map((m) => m[1]!)
  it('imports tokens first, then base, and every sheet exactly once', () => {
    expect(imports[0]).toBe('./tokens.css')
    expect(imports[1]).toBe('./base.css')
    const sheets = allSheets()
      .map((f) => `./${relative(STYLES, f)}`)
      .filter((f) => f !== './index.css')
    expect([...imports].sort()).toEqual(sheets.sort())
    expect(new Set(imports).size).toBe(imports.length)
  })
  it('is the only stylesheet the renderer entry imports', () => {
    const main = read(join(SRC, 'main.tsx'))
    expect([...main.matchAll(/^import\s+'([^']+\.css)'/gm)].map((m) => m[1])).toEqual(['./styles/index.css'])
    expect(main).not.toMatch(/@fontsource/)
  })
})

describe('stylesheet lint', () => {
  for (const file of allSheets()) {
    const name = relative(STYLES, file)
    const css = stripComments(read(file))
    const decls = [...css.matchAll(/(^|[;{\s])([a-z-]+)\s*:\s*([^;{}]+)/g)].map((m) => ({ prop: m[2]!, value: m[3]!.trim() }))

    it(`${name}: no font shorthand except font: inherit (I1)`, () => {
      expect(decls.filter((d) => d.prop === 'font' && d.value !== 'inherit').map((d) => `font: ${d.value}`)).toEqual([])
    })

    it(`${name}: font weights are 400, 500 or 600 only`, () => {
      const w = decls.filter((d) => d.prop === 'font-weight' && !/^(400|500|600|inherit)$/.test(d.value) && !(name === 'base.css' && /^\d+ \d+$/.test(d.value)))
      expect(w.map((d) => `font-weight: ${d.value}`)).toEqual([])
    })

    if (name !== 'tokens.css') {
      it(`${name}: no colour literal (every colour is a token)`, () => {
        const lit = /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(/i
        // A mask paints nothing: its image is read for alpha only (mask-mode alpha, the default for an image), so the
        // opaque stop of a fade (`#000`) is an opacity, not a colour a theme token could stand for.
        const paints = (d: { prop: string }): boolean => !MASK_PROPS.includes(d.prop)
        expect(decls.filter((d) => paints(d) && lit.test(d.value)).map((d) => `${d.prop}: ${d.value}`)).toEqual([])
      })
    }

    it(`${name}: no network URL (fonts and images are bundled)`, () => {
      expect(css).not.toMatch(/url\(\s*['"]?(https?:)?\/\//i)
      expect(css).not.toMatch(/@import\s+(url\()?['"]?https?:/i)
    })

    if ((U1_SHEETS as readonly string[]).includes(name)) {
      it(`${name}: uses no legacy --c-* or --s<n> alias (U1-owned sheet)`, () => {
        const legacy = name === 'tokens.css' ? decls.filter((d) => /var\(--(c-[a-z-]+|s\d|font-head)\)/.test(d.value) && !/^--/.test(d.prop)) : decls.filter((d) => /var\(--(c-[a-z-]+|s\d|font-head)\)/.test(d.value))
        expect(legacy.map((d) => `${d.prop}: ${d.value}`)).toEqual([])
      })
    }
  }

  // Updated (INT-R Wave 2A close): every bundled file is a source and every source a bundled file, compared as sets: a
  // Noto Sans Devanagari file is now the source of two faces (its digits at size-adjust 117 %, the rest at 100 %), so
  // the list of sources repeats it (base.css; tokens.test.ts holds the split).
  it('@font-face sources are the bundled woff2 files', () => {
    const base = read(join(STYLES, 'base.css'))
    const urls = [...base.matchAll(/url\('([^']+)'\)/g)].map((m) => m[1]!.replace('../assets/fonts/', ''))
    expect([...new Set(urls)].sort()).toEqual(readdirSync(join(SRC, 'assets/fonts')).filter((f) => f.endsWith('.woff2')).sort())
  })
})

// Added (INT-R residue, W16/W18 on a state tag): one open state tag (`Vg` of an open Moon) was drawn two ways, the
// Overview's rule 2 px under its code with skip-ink on (cut round the g's tail) and the Daśā inspector's interim copy
// at 3.5 px; base.css had no `.tag.vy`. The one rule is base.css's (its code greyed and dotted 1 px, skip-ink off, 3.5 px
// under its baseline, lifted inside its frame); a view sheet never declares a decoration, an offset or a lift of its
// own for a marked tag (U3's overview.css and U4's dashas.css copies are gone). e2e steps/shell.mjs reads base.css's
// rule from device pixels in both box models.
describe('the varies mark on a state tag is one rule (base.css .tag.vy)', () => {
  const rulesOf = (css: string): { selector: string; body: string }[] => {
    const out: { selector: string; body: string }[] = []
    const walk = (text: string): void => {
      for (const b of blocks(text)) {
        if (/^@(media|supports|container|layer)\b/.test(b.head)) walk(b.body)
        else if (!b.head.startsWith('@')) for (const s of selectorList(b.head)) out.push({ selector: s, body: b.body })
      }
    }
    walk(css)
    return out
  }
  // Updated (INT-R residue, QA S2-q3 52): a badge whose word the birth time decides (the Yogas Notes column's Disputed) is
  // marked as a tag is, on the badge, so the one rule's subject is a marked tag or badge, `:is(.tag, .badge).vy`.
  const TAG_VY = /(\.(tag|badge)|:is\(\.tag, \.badge\))\.vy\b/
  it('base.css declares it once: the code greyed, dotted 1 px with skip-ink off at 3.5 px, lifted inside the frame', () => {
    const base = rulesOf(read(join(STYLES, 'base.css'))).filter((r) => TAG_VY.test(r.selector))
    const code = base.filter((r) => r.selector === ":is(.tag, .badge).vy > [aria-hidden='true']")
    expect(code).toHaveLength(1)
    const body = code[0]!.body.replace(/\s+/g, ' ')
    for (const d of ['position: relative', 'top: -1px', 'color: var(--text-3)', 'text-decoration-line: underline', 'text-decoration-style: dotted', 'text-decoration-thickness: 1px', 'text-decoration-skip-ink: none', 'text-underline-offset: 3.5px'])
      expect(body).toContain(`${d};`)
  })
  // Added (INT-R residue, QA reqU3-f3 289: the 1 px lift put the reph and the ो of वर्गो on the frame's top ring): a
  // Devanagari code has no ink under its baseline, so base.css leaves it on its baseline and draws its rule 2.5 px under
  // it, in one more rule on the same code (every Devanagari tag of the label script: `lang` or `.deva` on the code). It
  // sets those two and nothing else: the ink and the dotted rule stay the shared rule's.
  it('base.css leaves a Devanagari code or a figure on its baseline and draws its rule 2.5 px under it, in one rule', () => {
    const base = rulesOf(read(join(STYLES, 'base.css'))).filter((r) => TAG_VY.test(r.selector))
    // Updated (S3 §3.6 request, QA finS3-q1: the lift put Compare's open figure 1 px over the words of its row): a figure
    // (`.num`) has no ink under its baseline but a slash's foot, so it shares the Devanagari code's no-lift rule.
    const deva = base.filter((r) => r.selector === ":is(.tag, .badge).vy > [aria-hidden='true']:is(.deva, [lang='hi'], [lang='sa'], [lang='sa-Deva'], .num)")
    expect(deva).toHaveLength(1)
    expect(
      deva[0]!.body
        .split(';')
        .map((d) => d.trim().replace(/\s+/g, ' '))
        .filter(Boolean),
    ).toEqual(['top: 0', 'text-underline-offset: 2.5px'])
    expect(base.map((r) => r.selector)).toEqual([
      ':is(.tag, .badge).vy',
      ":is(.tag, .badge).vy > [aria-hidden='true']",
      ":is(.tag, .badge).vy > [aria-hidden='true']:is(.deva, [lang='hi'], [lang='sa'], [lang='sa-Deva'], .num)",
      ':is(.tag, .badge).vy .sub',
    ])
  })
  it('no other sheet draws a marked tag’s rule or lift', () => {
    const own = allSheets()
      .filter((f) => !f.endsWith('base.css'))
      .filter((f) => rulesOf(read(f)).some((r) => TAG_VY.test(r.selector) && /text-decoration|text-underline-offset|padding-bottom|line-height|vertical-align|\btop\b/.test(r.body)))
      .map((f) => relative(STYLES, f))
      .sort()
    expect(own).toEqual([])
  })
  // Added (INT-R residue, QA S2-q3 52): the guard above read only `.tag.vy`, so a view that marks a word INSIDE a plain tag
  // or badge and draws that word's rule itself passed it (yogas.css `:is(.tag, .badge) .yo-varies` at 2 px, skip-ink
  // on: cut round the g of `Rājayoga-kāraka` and touching its j and y). A marked tag is marked on the tag (`tag vy`) and
  // drawn by base.css alone, so no view rule sets a decoration or an underline offset on a varies mark (the shared
  // `.vy`, a view's own `.<x>-varies`, `[data-varies]`) that sits in a `.tag` or `.badge` (the same compound or an
  // ancestor's). A `:not()` or `:has()` names no ancestor (`.vy:not(.tag)` leaves tags out), so it is read as nothing.
  it('no view rule draws a varies mark’s rule inside a tag or badge (only base.css’s marked tag or badge does)', () => {
    const MARK = /\.vy(?![\w-])|\.[a-z][\w-]*-varies(?![\w-])|\[data-varies\b/
    const FRAME = /\.(tag|badge)(?![\w-])/
    const DRAWS = /(^|;)\s*(text-decoration(-[\w-]+)?|text-underline-offset)\s*:/
    const withoutPseudo = (s: string): string => {
      let out = s
      for (let at = out.search(/:(not|has)\(/); at >= 0; at = out.search(/:(not|has)\(/)) {
        let depth = 0
        let end = out.indexOf('(', at)
        for (; end < out.length; end++) {
          if (out[end] === '(') depth++
          else if (out[end] === ')' && --depth === 0) break
        }
        out = out.slice(0, at) + out.slice(end + 1)
      }
      return out
    }
    // the compounds of a complex selector (split at its top-level combinators)
    const compounds = (s: string): string[] => {
      const out: string[] = []
      let depth = 0
      let cur = ''
      for (const c of s) {
        if (c === '(' || c === '[') depth++
        else if (c === ')' || c === ']') depth--
        if (depth === 0 && /[\s>+~]/.test(c)) {
          if (cur) out.push(cur)
          cur = ''
        } else cur += c
      }
      if (cur) out.push(cur)
      return out
    }
    const inFrame = (selector: string): boolean => {
      const cs = compounds(withoutPseudo(selector))
      const frame = cs.findIndex((c) => FRAME.test(c))
      return frame >= 0 && cs.slice(frame).some((c) => MARK.test(c))
    }
    // the reader itself: the selectors it is for are read as such, and those it is not for are not
    expect(['.view-yogas :is(.tag, .badge) .yo-varies','.view-x .tag .vy', '.view-x .badge.vy', '.view-x .tag [data-varies]', '.view-x .tag > .vg-varies'].map((s) => inFrame(s))).toEqual([true, true, true, true, true])
    expect(['.view-dashas .vy:not(.tag)', '.view-x .vy .tag', '.view-x .tag.varies', '.view-x .badge-unverified .vy', '.view-x dd:has(.mk .tag) .vy', '.view-x .vy-line .tag'].map((s) => inFrame(s))).toEqual([false, false, false, false, false, false])
    const own = allSheets()
      .filter((f) => !f.endsWith('base.css'))
      .flatMap((f) =>
        rulesOf(read(f))
          .filter((r) => inFrame(r.selector) && DRAWS.test(stripComments(r.body)))
          .map((r) => `${relative(STYLES, f)} ${r.selector}`),
      )
      .sort()
    expect(own).toEqual([])
  })
})
