/**
 * Fonts and type (plan-final §2.7: owned by U1a in Wave 0, then INT).
 *
 * - verifyFonts: no tofu and no silent system fallback. Every rendered text element and form control names a bundled
 *   family first in its computed font-family (so ASCII is covered too: a `monospace` or `system-ui` element fails).
 *   Every non-ASCII character on screen must be covered by the unicode-range of a bundled face that loads, must not be
 *   one of the code points no bundled cmap has (NOT_IN_CMAP), and must actually be in the cmap of the bundled face the
 *   browser picks for it, walking the element's own font-family stack exactly as the browser does (a face whose range
 *   covers a character but whose cmap lacks it hands the character to the next family). Each miss names its place
 *   (dialog, view or shell); FONT_TOLERANCES lists the known ones under their owners.
 * - verifyIast: the IAST set ā ī ū ṛ ṝ ḷ ḹ ṅ ñ ṭ ḍ ṇ ś ṣ ṃ ḥ (and capitals) renders from the bundled UI and display
 *   faces, proven twice: by the woff2 cmaps, and in the page by setting each glyph with two different generic
 *   fallbacks, which give the same advance only when the bundled face draws it.
 * - verifyTabularNums: every rendered text node that holds a digit computes `font-variant-numeric: tabular-nums`, and
 *   no inline style uses the `font` shorthand (DESIGN.md §1 I1, §8 typeAudit 1–2).
 * - verifyTypeAudit: every rendered text computes a weight the design allows (400, 500 or 600; Source Serif 4 400 or
 *   500, DESIGN.md §2.2), and every italic text really renders slanted: its face has an italic style, or the browser
 *   may synthesise one (`font-synthesis-style: auto`). With no italic face bundled, `font-synthesis: none` would draw
 *   italic text upright and silently drop a deliberate cue (the transit labels, display §9.4). Each audit then runs
 *   verifyTypeFloor: every drawn text is at least 10 CSS px as rendered and none sits at 11.5 / 12.5 px (SCOPE I4,
 *   DESIGN.md §2.2 "Floor and steps"); TYPE_FLOOR_TOLERANCES lists the known misses under their owners. The driver
 *   also runs it over the charts and their legends after every verifyCharts (`within`), so every chart style and
 *   label language is measured, not only the default North chart of the views' audits.
 * - verifyHyphens: the prototype's hyphenAudit (DESIGN.md §2.2, §8). The bundled Inter latin face is patched so that
 *   tabular figures leave the hyphen proportional, bare and between figures (`2027-01-06`, where `calt` first makes it
 *   `hyphen.case`); the unpatched face sets an ISO date as `2027 - 01 - 06`.
 *
 * The cmaps are read straight from the bundled woff2 files (WOFF2 §5: Brotli-compressed table stream; `cmap` is never
 * transformed), so the check needs no font tooling.
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { brotliDecompressSync } from 'node:zlib'
import { ROOT, registerTolerances } from './harness.mjs'

/**
 * Code points that are in no bundled cmap, so text must never use them; draw them as SVG. verifyFonts fails if a
 * bundled face gains one of them (the list would be stale). ↑ and ↓ are in the Inter and Source Serif 4 latin faces and are not listed: plan-final D26 still draws the
 * dignity marks as SVG symbols, by rule rather than for want of a glyph.
 */
export const NOT_IN_CMAP = new Set([...'→←≥≤│℞◆★□○●△▲▼'])
/**
 * The bundled families, by their exact `font-family` names in the @font-face rules (optionally quoted). Exact, so a
 * look-alike system family ("Inter Variable", "Noto Serif", "Source Serif Pro") is never taken for a bundled one.
 */
export const BUNDLED_FAMILY = /^["']?(Inter|Source Serif 4|Noto Sans Devanagari)["']?$/
export const IAST = 'āīūṛṝḷḹṅñṭḍṇśṣṃḥ'
const IAST_ALL = IAST + IAST.toUpperCase()

const STYLES = join(ROOT, 'src', 'renderer', 'src', 'styles')

// ---------------------------------------------------------------------------------------------- woff2 cmap reader

const KNOWN_TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill']

function readBase128(buf, at) {
  let v = 0
  for (let i = 0; i < 5; i++) {
    const b = buf[at.p++]
    if (i === 0 && b === 0x80) throw new Error('woff2: UIntBase128 with a leading zero')
    v = v * 128 + (b & 0x7f)
    if ((b & 0x80) === 0) return v
  }
  throw new Error('woff2: UIntBase128 longer than 5 bytes')
}

/** The set of code points a woff2 face maps to a real glyph. */
export function woff2Cmap(file) {
  const buf = readFileSync(file)
  if (buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error(`${file}: not a woff2 file`)
  if (buf.toString('latin1', 4, 8) === 'ttcf') throw new Error(`${file}: font collections are not supported`)
  const numTables = buf.readUInt16BE(12)
  const compressed = buf.readUInt32BE(20)
  const at = { p: 48 }
  const tables = []
  for (let i = 0; i < numTables; i++) {
    const flags = buf[at.p++]
    const idx = flags & 0x3f
    const tag = idx === 63 ? buf.toString('latin1', at.p, (at.p += 4)) : KNOWN_TAGS[idx]
    const version = (flags >> 6) & 3
    const origLength = readBase128(buf, at)
    const transformed = tag === 'glyf' || tag === 'loca' ? version !== 3 : version !== 0
    const length = transformed ? readBase128(buf, at) : origLength
    tables.push({ tag, length })
  }
  const stream = brotliDecompressSync(buf.subarray(at.p, at.p + compressed))
  let off = 0
  let cmapAt = -1
  for (const t of tables) {
    if (t.tag === 'cmap') cmapAt = off
    off += t.length
  }
  if (cmapAt < 0) throw new Error(`${file}: no cmap table`)
  if (off !== stream.length) throw new Error(`${file}: table lengths ${off} ≠ decompressed stream ${stream.length}`)
  const cmap = stream.subarray(cmapAt)
  const n = cmap.readUInt16BE(2)
  const subtables = []
  for (let i = 0; i < n; i++) {
    const platform = cmap.readUInt16BE(4 + 8 * i)
    const encoding = cmap.readUInt16BE(6 + 8 * i)
    const offset = cmap.readUInt32BE(8 + 8 * i)
    subtables.push({ platform, encoding, offset, format: cmap.readUInt16BE(offset) })
  }
  const pick =
    subtables.find((s) => s.format === 12 && (s.platform === 3 || s.platform === 0)) ??
    subtables.find((s) => s.format === 4 && (s.platform === 3 || s.platform === 0))
  if (!pick) throw new Error(`${file}: no Unicode cmap subtable of format 4 or 12`)
  const cps = new Set()
  const o = pick.offset
  if (pick.format === 12) {
    const groups = cmap.readUInt32BE(o + 12)
    for (let g = 0; g < groups; g++) {
      const start = cmap.readUInt32BE(o + 16 + 12 * g)
      const end = cmap.readUInt32BE(o + 20 + 12 * g)
      const glyph = cmap.readUInt32BE(o + 24 + 12 * g)
      for (let cp = start; cp <= end; cp++) if (glyph + (cp - start) !== 0) cps.add(cp)
    }
  } else {
    const segs = cmap.readUInt16BE(o + 6) / 2
    const ends = o + 14
    const starts = ends + 2 * segs + 2
    const deltas = starts + 2 * segs
    const rangeOffsets = deltas + 2 * segs
    for (let s = 0; s < segs; s++) {
      const end = cmap.readUInt16BE(ends + 2 * s)
      const start = cmap.readUInt16BE(starts + 2 * s)
      const delta = cmap.readInt16BE(deltas + 2 * s)
      const ro = cmap.readUInt16BE(rangeOffsets + 2 * s)
      for (let cp = start; cp <= end && cp !== 0xffff; cp++) {
        let glyph
        if (ro === 0) glyph = (cp + delta) & 0xffff
        else {
          const g = cmap.readUInt16BE(rangeOffsets + 2 * s + ro + 2 * (cp - start))
          glyph = g === 0 ? 0 : (g + delta) & 0xffff
        }
        if (glyph !== 0) cps.add(cp)
      }
    }
  }
  return cps
}

// ---------------------------------------------------------------------------------------------- bundled faces

function parseRanges(ur) {
  return ur.split(',').map((part) => {
    const m = part.trim().replace(/^U\+/i, '').split('-')
    if (m[0].includes('?')) return [parseInt(m[0].replace(/\?/g, '0'), 16), parseInt(m[0].replace(/\?/g, 'F'), 16)]
    const a = parseInt(m[0], 16)
    return [a, m[1] ? parseInt(m[1], 16) : a]
  })
}

let facesCache = null
/** The @font-face rules of styles/base.css with their files' cmaps: {family, file, ranges, cmap}. */
export function bundledFaces() {
  if (facesCache) return facesCache
  const css = readFileSync(join(STYLES, 'base.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
  facesCache = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => {
    const body = m[1]
    const family = /font-family:\s*([^;]+);/.exec(body)[1].trim().replace(/^['"]|['"]$/g, '')
    const url = /url\('([^']+)'\)/.exec(body)[1]
    const file = resolve(dirname(join(STYLES, 'base.css')), url)
    return { family, file, ranges: parseRanges(/unicode-range:\s*([^;]+);/.exec(body)[1]), cmap: woff2Cmap(file) }
  })
  return facesCache
}

/**
 * The bundled face that draws `cp` for an element whose computed font-family is `stack`, or null when the browser
 * would reach a system font. Per family: the face whose unicode-range covers the character; if its cmap lacks the
 * glyph, the next family is tried.
 */
export function drawingFace(cp, stack) {
  const families = stack.split(',').map((f) => f.trim().replace(/^['"]|['"]$/g, ''))
  for (const fam of families) {
    const face = bundledFaces().find((f) => f.family === fam && f.ranges.some(([a, b]) => cp >= a && cp <= b))
    if (face?.cmap.has(cp)) return face
  }
  return null
}

const hex = (cp) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`

// ---------------------------------------------------------------------------------------------- checks

/**
 * Characters the views still drew without a bundled glyph when U1a landed (the font swap dropped the Greek subset the
 * old Noto Sans brought, and no Greek or arrow face may be added: SCOPE "do not re-download"). Each entry names its
 * owner, who deletes it with the fix; `finish` lists entries that matched nothing in a run. A hit is
 * `{ ch, where, why }`: the character, where it sits (`dialog "<name>"`, the view of its `view-<v>` root, or `shell`, as
 * verifyNoDevStrings reports it) and what is wrong (`no bundled glyph` or `NOT_IN_CMAP`). An entry tolerates exact
 * characters in one place only, so the same character anywhere else still fails.
 */
export const FONT_TOLERANCES = []
registerTolerances('font', FONT_TOLERANCES)

/**
 * No tofu and no system fallback, over the whole document (every view, panel and dialog that is rendered, whether
 * scrolled into view or not). Per character and place: covered by the unicode-range of a bundled face that loads, not
 * in NOT_IN_CMAP, and in the cmap of the bundled face the browser picks for each font-family stack it is set in. Per
 * element: the first family of every rendered text and form control is a bundled one.
 */
export async function verifyFonts(ctx, context) {
  const { page } = ctx
  const r = await page.evaluate(async (familyRe) => {
    const bundled = new RegExp(familyRe)
    await document.fonts.ready
    const seen = new Map() // `${char}\u0000${where}` -> { ch, where, stacks: Set }
    const systemFirst = new Map() // stack -> an element that renders text in it with a non-bundled first family
    const viewOf = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const c = [...e.classList].find((x) => /^view-[a-z]+$/.test(x))
        if (c) return c.slice(5)
      }
      return null
    }
    const where = (el) => {
      const dlg = el.closest('[role="dialog"]')
      return dlg ? `dialog "${dlg.getAttribute('aria-label') ?? dlg.querySelector('h2')?.textContent ?? ''}"` : (viewOf(el) ?? 'shell')
    }
    const firstBundled = (el, stack) => {
      if (!bundled.test(stack.split(',')[0].trim()) && !systemFirst.has(stack)) systemFirst.set(stack, `<${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : ''}>`)
    }
    for (const el of document.querySelectorAll('input, select, textarea, button')) {
      if (el.getClientRects().length && !['checkbox', 'radio', 'hidden', 'range', 'color'].includes(el.type)) firstBundled(el, getComputedStyle(el).fontFamily)
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement
      if (!el || el.closest('.visually-hidden, option') || !el.getClientRects().length || !(walker.currentNode.textContent ?? '').trim()) continue
      const stack = getComputedStyle(el).fontFamily
      firstBundled(el, stack)
      const at = where(el)
      for (const ch of walker.currentNode.textContent ?? '') {
        if (ch.codePointAt(0) <= 0x7e) continue
        const key = `${ch}\u0000${at}`
        if (!seen.has(key)) seen.set(key, { ch, where: at, stacks: new Set() })
        seen.get(key).stacks.add(stack)
      }
    }
    const ranges = (ur) =>
      ur.split(',').map((part) => {
        const m = part.trim().replace(/^U\+/i, '').split('-')
        if (m[0].includes('?')) return [parseInt(m[0].replace(/\?/g, '0'), 16), parseInt(m[0].replace(/\?/g, 'F'), 16)]
        const a = parseInt(m[0], 16)
        return [a, m[1] ? parseInt(m[1], 16) : a]
      })
    const faces = [...document.fonts].filter((f) => bundled.test(f.family))
    const uncovered = []
    const failedLoad = []
    for (const ch of new Set([...seen.values()].map((v) => v.ch))) {
      const cp = ch.codePointAt(0)
      const face = faces.find((f) => ranges(f.unicodeRange).some(([a, b]) => cp >= a && cp <= b))
      if (!face) uncovered.push(ch)
      else if (face.status !== 'loaded') await face.load().catch(() => failedLoad.push(ch))
    }
    return { hits: [...seen.values()].map((v) => ({ ch: v.ch, where: v.where, stacks: [...v.stacks] })), uncovered, failedLoad, systemFirst: [...systemFirst.entries()] }
  }, BUNDLED_FAMILY.source)

  // Per character and place: what is wrong with it, if anything.
  const problems = []
  for (const h of r.hits) {
    const cp = h.ch.codePointAt(0)
    const why = []
    if (r.uncovered.includes(h.ch)) why.push('no bundled unicode-range covers it')
    if (r.failedLoad.includes(h.ch)) why.push('its bundled face failed to load')
    if (NOT_IN_CMAP.has(h.ch)) why.push('NOT_IN_CMAP (draw it as SVG)')
    const noGlyph = h.stacks.filter((stack) => !drawingFace(cp, stack))
    if (noGlyph.length) why.push(`no bundled glyph in ${noGlyph.join(' | ')}`)
    if (why.length) problems.push({ ch: h.ch, where: h.where, why: why.join('; ') })
  }
  const tolerated = []
  const bad = []
  for (const p of problems) {
    const rule = FONT_TOLERANCES.find((t) => t.test(p))
    const said = `${hex(p.ch.codePointAt(0))} ${p.ch} in ${p.where}: ${p.why}`
    if (rule) {
      rule.used = true
      tolerated.push(`${hex(p.ch.codePointAt(0))} ${p.ch} in ${p.where} (${rule.owner.split(':')[0]})`)
    } else bad.push(said)
  }
  const stale = [...NOT_IN_CMAP].filter((c) => bundledFaces().some((f) => f.cmap.has(c.codePointAt(0)) && f.ranges.some(([a, b]) => c.codePointAt(0) >= a && c.codePointAt(0) <= b)))
  bad.push(...r.systemFirst.map(([stack, el]) => `${el} set in "${stack}" (first family not bundled)`), ...stale.map((c) => `${c} is listed in NOT_IN_CMAP but a bundled face has it`))
  const chars = new Set(r.hits.map((h) => h.ch))
  const places = [...new Set(r.hits.map((h) => h.where))]
  ctx.check(
    bad.length === 0,
    `${context}: every text starts its font stack with a bundled face; ${chars.size} distinct non-ASCII characters in ${places.join(', ') || 'no place'} drawn by bundled fonts` +
      `${bad.length ? ` (missing: ${bad.join(', ')})` : ''}${tolerated.length ? ` [tolerated: ${tolerated.join('; ')}]` : ''}`,
  )
}

/** IAST renders from the bundled faces: by cmap, and in the page by advance width under two different fallbacks. */
export async function verifyIast(ctx, context) {
  const { page } = ctx
  const byCmap = []
  for (const [family, stack] of [
    ['Inter', 'Inter'],
    ['Source Serif 4', "'Source Serif 4'"],
  ]) {
    for (const ch of IAST_ALL) if (drawingFace(ch.codePointAt(0), stack)?.family !== family) byCmap.push(`${ch} not in ${family}`)
  }
  const inPage = await page.evaluate(async (chars) => {
    const out = []
    const c = document.createElement('canvas').getContext('2d')
    for (const [family, weights] of [
      ['Inter', [400, 600]],
      ["'Source Serif 4'", [400, 500]],
    ]) {
      for (const w of weights) {
        await document.fonts.load(`${w} 40px ${family}`, chars)
        for (const ch of chars) {
          c.font = `${w} 40px ${family}, monospace`
          const a = c.measureText(ch).width
          c.font = `${w} 40px ${family}, serif`
          const b = c.measureText(ch).width
          if (Math.abs(a - b) > 1e-6 || a === 0) out.push(`${ch} ${family} ${w}`)
        }
      }
    }
    return out
  }, IAST_ALL)
  const bad = [...byCmap, ...inPage]
  ctx.check(bad.length === 0, `${context}: IAST ${[...IAST].join(' ')} (and capitals) render from the bundled Inter and Source Serif 4 faces${bad.length ? ` (missing: ${bad.join(', ')})` : ''}`)
}

/** I1: tabular figures on every rendered digit; no `font` shorthand in inline styles (it resets the numerals). */
export async function verifyTabularNums(ctx, context) {
  const { page } = ctx
  const r = await page.evaluate(() => {
    const bad = []
    let nodes = 0
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const t = walker.currentNode.textContent ?? ''
      if (!/[0-9०-९]/.test(t)) continue
      const el = walker.currentNode.parentElement
      if (!el || el.closest('.visually-hidden, option, title') || !el.getClientRects().length) continue
      nodes += 1
      const fvn = getComputedStyle(el).fontVariantNumeric
      if (!fvn.includes('tabular-nums')) bad.push(`"${t.trim().slice(0, 24)}" in <${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.split(' ')[0]}` : ''}> (${fvn})`)
    }
    const shorthand = [...document.querySelectorAll('[style]')].filter((el) => /(^|;)\s*font\s*:/.test(el.getAttribute('style') ?? '') && !/(^|;)\s*font\s*:\s*inherit\s*(;|$)/.test(el.getAttribute('style') ?? '')).length
    return { nodes, bad, shorthand }
  })
  const problems = [...r.bad.slice(0, 5), ...(r.bad.length > 5 ? [`and ${r.bad.length - 5} more`] : []), ...(r.shorthand ? [`${r.shorthand} inline font shorthand(s)`] : [])]
  ctx.check(problems.length === 0 && r.nodes > 0, `${context}: ${r.nodes} text nodes with digits set in tabular figures${problems.length ? ` (not tabular: ${problems.join('; ')})` : ''}`)
}

/**
 * DESIGN.md §2.2 weights and real italics, over every rendered text node and form control:
 * - the computed weight is 400, 500 or 600 (Source Serif 4, the display face: 400 or 500), so a UA `bold` (700) on
 *   <b>, <strong> or <th>, or a 600 on a display heading, fails;
 * - italic or oblique text renders slanted: a bundled face of its first family has that style, or the element allows
 *   style synthesis. `italic` names how many italic texts were checked; a step that must show italics (the transit
 *   labels) passes `{ italic: '<selector>' }` and fails if none of those elements is italic.
 */
export async function verifyTypeAudit(ctx, context, { italic = null } = {}) {
  const { page } = ctx
  const r = await page.evaluate(async (italicSel) => {
    await document.fonts.ready
    const faces = [...document.fonts].map((f) => ({ family: f.family.replace(/^["']|["']$/g, ''), style: f.style }))
    const badWeight = new Map()
    const upright = new Map()
    let nodes = 0
    let italics = 0
    const els = new Set()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const el = walker.currentNode.parentElement
      if (!el || !(walker.currentNode.textContent ?? '').trim() || el.closest('.visually-hidden, option, title, desc') || !el.getClientRects().length) continue
      els.add(el)
    }
    for (const el of document.querySelectorAll('input, select, textarea, button')) if (el.getClientRects().length) els.add(el)
    const tag = (el) => `<${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className ? `.${el.className.split(' ')[0]}` : ''}>`
    for (const el of els) {
      nodes += 1
      const cs = getComputedStyle(el)
      const first = cs.fontFamily.split(',')[0].trim().replace(/^["']|["']$/g, '')
      const w = Number(cs.fontWeight)
      const allowed = first === 'Source Serif 4' ? [400, 500] : [400, 500, 600]
      if (!allowed.includes(w)) badWeight.set(`${tag(el)} ${w} in ${first}`, (el.textContent ?? el.value ?? '').trim().slice(0, 24))
      if (cs.fontStyle !== 'normal') {
        italics += 1
        const hasFace = faces.some((f) => f.family === first && f.style !== 'normal')
        if (!hasFace && cs.fontSynthesisStyle !== 'auto') upright.set(`${tag(el)} in ${first}`, (el.textContent ?? '').trim().slice(0, 24))
      }
    }
    const want = italicSel ? [...document.querySelectorAll(italicSel)].filter((e) => e.getClientRects().length) : []
    const wantItalic = want.filter((e) => getComputedStyle(e).fontStyle !== 'normal').length
    return { nodes, italics, badWeight: [...badWeight.entries()], upright: [...upright.entries()], want: want.length, wantItalic }
  }, italic)
  const problems = [
    ...r.badWeight.slice(0, 6).map(([k, t]) => `weight: ${k} "${t}"`),
    ...(r.badWeight.length > 6 ? [`and ${r.badWeight.length - 6} more weights`] : []),
    ...r.upright.slice(0, 4).map(([k, t]) => `italic drawn upright: ${k} "${t}"`),
    ...(italic && (r.want === 0 || r.wantItalic !== r.want) ? [`${r.wantItalic} of ${r.want} ${italic} italic`] : []),
  ]
  ctx.check(
    problems.length === 0 && r.nodes > 0,
    `${context}: ${r.nodes} texts in weights 400/500/600 (display face 400/500); ${r.italics} italic texts render slanted${italic ? ` (${r.wantItalic} of ${r.want} ${italic})` : ''}${problems.length ? ` (${problems.join('; ')})` : ''}`,
  )
  await verifyTypeFloor(ctx, context)
}

/**
 * Text drawn under SCOPE I4's floor or at DESIGN §2.2's 11.5 / 12.5 px strays that the views and the chart still had
 * when the floor check landed (INT-R cohesion f3), none of them INT-R's. Each entry names its owner and the request
 * filed for it; the owner deletes it with the fix, and `finish` lists entries that matched nothing in a full run. A hit
 * is `{ where, el, classes, px, declared, text }` (verifyTypeFloor); an entry names the view and exact classes, so a new
 * small text anywhere else still fails.
 */
export const TYPE_FLOOR_TOLERANCES = [
  // Dropped in INT-R Wave 2A close: U2's East centre caption varga name at 11.5 px (the full run reported the entry as
  // matching nothing): model/chartScene.ts CTR_NAME_EAST draws it at 12 px (SCOPE I4, DESIGN §2.2 steps), so an 11.5
  // there is a regression again, not a known miss.
  // Dropped in INT-R w2a (item 8), each by its source, since a stale entry hides a lowered size again: U2's R / C
  // markers, North numerals, legend marker sample and East house numerals at 9 px (chartScene.ts MIN_CHART_FONT 10 at
  // every DPR, `up` floors mk, sn and eastFurn at it; chart.css .lg-mk and .lg-num 10 px); U3/S1's Overview legend
  // numerals 8.5 px and the pāda ruler at 0.977 of its viewBox (overview.css .pr-t 10 px; Inspector.tsx draws the ruler
  // 1:1 at its column's width); I2/S7's intake Resolved list at 11.5 px and the sensitivity strip's 9 px keys
  // (birthform.css .kv2 12 px, .s-t.sm and .s-ct.sm --fs-2xs). Earlier: the three U5/S5 entries (INT-R f4: Pañcāṅga day
  // strip and limb, Transits wheel and Saturn timeline, raised to the floor) and U7b's lane names (W2A: --fs-sm).
]
registerTolerances('type-floor', TYPE_FLOOR_TOLERANCES)
/** Each failing size is printed once per run (view, element, size), so the log lists them all for their owners. */
const typeFloorLogged = new Set()

/**
 * SCOPE I4 and DESIGN.md §2.2 "Floor and steps", measured as drawn: every rendered text (a text node's element: HTML,
 * or SVG text and tspan, whose size is its computed font size times the scale of its screen CTM, so a scaled viewBox
 * counts) is at least 10 CSS px, and no HTML or unscaled SVG text computes 11.5 or 12.5 px. `test/ui/tokens.test.ts`
 * holds the style sheets' `px` declarations to the same rule; this check also catches sizes that a sheet sets in `em`
 * (a gloss at 0.86 em of an 11 px line is 9.46 px) and sizes the TypeScript sets inline (the chart packer's marker and
 * numeral sizes, the day-strip and timeline constants), which no grep of the sheets sees. Visually hidden texts (read
 * aloud, not drawn), `<title>` / `<desc>` tooltips and `visibility: hidden` measuring probes are not drawn text.
 * `within` (a selector) measures only the texts inside the rendered elements it matches: the driver passes the charts
 * and their legends after each verifyCharts (INT-R f4, QA coh-q3 item 5: the East chart's 11.5 px centre caption and
 * 9 px house numerals were on screen in every East chart, and no audit measured one, since the views audit their
 * default North chart).
 */
export async function verifyTypeFloor(ctx, context, { within = null } = {}) {
  const { page } = ctx
  const r = await page.evaluate((within) => {
    const viewOf = (el) => {
      for (let e = el; e; e = e.parentElement) {
        const c = [...e.classList].find((x) => /^view-[a-z]+$/.test(x))
        if (c) return c.slice(5)
      }
      return null
    }
    const where = (el) => {
      const dlg = el.closest('[role="dialog"]')
      return dlg ? `dialog "${dlg.getAttribute('aria-label') ?? dlg.querySelector('h2')?.textContent ?? ''}"` : (viewOf(el) ?? 'shell')
    }
    const hits = new Map()
    const seen = new Set()
    let nodes = 0
    let least = Infinity
    const roots = within ? [...document.querySelectorAll(within)].filter((e) => e.getClientRects().length) : [document.body]
    for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        const el = walker.currentNode.parentElement
        if (!el || seen.has(el) || !(walker.currentNode.textContent ?? '').trim()) continue
        seen.add(el)
        if (el.closest('.visually-hidden, option, title, desc, style, script') || !el.getClientRects().length) continue
        const cs = getComputedStyle(el)
        if (cs.visibility === 'hidden') continue
        nodes += 1
        const declared = parseFloat(cs.fontSize)
        let scale = 1
        if (el instanceof SVGGraphicsElement) {
          const m = el.getScreenCTM()
          if (m) scale = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c))
        }
        const px = declared * scale
        least = Math.min(least, px)
        // a hundredth of a pixel of scaling is not a smaller size
        const under = px < 9.99
        const stray = Math.abs(scale - 1) < 0.005 && [11.5, 12.5].some((s) => Math.abs(declared - s) < 0.005)
        if (!under && !stray) continue
        const classes = (el.getAttribute('class') ?? '').trim().split(/\s+/).filter(Boolean)
        // the classes of its ancestors up to the view, dialog or body, nearest first, so a tolerance can name the
        // rule's context (`.kv2 dt`, `.ds .tick-t`) and not every text of that size in the view
        const anc = []
        for (let a = el.parentElement; a && a !== document.body && !a.matches('[role="dialog"]'); a = a.parentElement) {
          anc.push(...(a.getAttribute('class') ?? '').trim().split(/\s+/).filter(Boolean))
          if ([...a.classList].some((x) => /^view-[a-z]+$/.test(x))) break
        }
        const at = where(el)
        const rounded = Math.round(px * 100) / 100
        const key = `${at}|${el.tagName.toLowerCase()}|${classes.join('.')}|${anc.join('.')}|${rounded}`
        const h = hits.get(key)
        if (h) h.n += 1
        else
          hits.set(key, {
            where: at,
            el: `${el.tagName.toLowerCase()}${classes.length ? `.${classes.join('.')}` : ''}`,
            tag: el.tagName.toLowerCase(),
            classes,
            anc,
            px: rounded,
            declared,
            scaled: Math.abs(scale - 1) >= 0.005,
            text: (walker.currentNode.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 24),
            n: 1,
          })
      }
    }
    return { nodes, least: Number.isFinite(least) ? Math.round(least * 100) / 100 : null, hits: [...hits.values()] }
  }, within)
  const said = (h) => `${h.where} ${h.el} ${h.px} px${h.scaled ? ` (${h.declared} px scaled)` : ''} ×${h.n} "${h.text}"`
  const tolerated = []
  const bad = []
  for (const h of r.hits) {
    const rule = TYPE_FLOOR_TOLERANCES.find((t) => t.test(h))
    if (rule) {
      rule.used = true
      tolerated.push(`${said(h)} (${rule.owner.split(':')[0]})`)
    } else {
      bad.push(said(h))
      const key = `${h.where}|${h.el}|${h.px}`
      if (!typeFloorLogged.has(key)) {
        typeFloorLogged.add(key)
        console.log(`    type floor [${h.where}] ${h.el}: ${h.px} px${h.scaled ? ` (${h.declared} px scaled)` : ''} "${h.text}"`)
      }
    }
  }
  ctx.check(
    bad.length === 0 && r.nodes > 0,
    `${context}: ${r.nodes} texts drawn at 10 px or more and none at 11.5 / 12.5 px (SCOPE I4; smallest ${r.least} px)` +
      `${bad.length ? ` (found: ${bad.slice(0, 10).join('; ')}${bad.length > 10 ? `; and ${bad.length - 10} more` : ''})` : ''}` +
      `${tolerated.length ? ` [tolerated: ${tolerated.slice(0, 6).join('; ')}${tolerated.length > 6 ? `; and ${tolerated.length - 6} more` : ''}]` : ''}`,
  )
}

/**
 * DESIGN.md §2.2 / §8 hyphenAudit: at 13 px in the UI face, ten bare hyphens with `tabular-nums` and the two hyphens
 * inside `2027-01-06` (its width less `20270106`'s, halved) each measure one proportional hyphen within 0.05 px. Fails
 * when the unpatched Inter (figure-width tabular hyphen) is the face that loads.
 */
export async function verifyHyphens(ctx, context) {
  const { page } = ctx
  const r = await page.evaluate(async () => {
    await document.fonts.load('400 13px Inter', '-0123456789')
    const m = (t, v) => {
      const e = document.createElement('span')
      e.style.cssText = `position:absolute;visibility:hidden;white-space:pre;font-family:var(--font-ui);font-weight:400;font-size:13px;font-variant-numeric:${v}`
      e.textContent = t
      document.body.appendChild(e)
      const w = e.getBoundingClientRect().width
      e.remove()
      return w
    }
    const prop = m('-', 'normal')
    const bare = m('----------', 'tabular-nums') / 10
    const inDate = (m('2027-01-06', 'tabular-nums') - m('20270106', 'tabular-nums')) / 2
    const digit = m('0', 'tabular-nums')
    return { prop, bare, inDate, digit }
  })
  const f = (x) => x.toFixed(2)
  ctx.check(
    r.prop > 0 && Math.abs(r.bare - r.prop) <= 0.05 && Math.abs(r.inDate - r.prop) <= 0.05,
    `${context}: tabular figures leave the hyphen proportional (13 px: bare ${f(r.bare)}, in a date ${f(r.inDate)}, proportional ${f(r.prop)}; a tabular digit is ${f(r.digit)})`,
  )
}
