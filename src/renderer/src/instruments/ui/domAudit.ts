/**
 * The page checks of an instrument (INSTRUMENTS §1.3; A7; docs/spec/redesign/IK.md §7): the part of kit/audit.ts's
 * duty that needs the DOM library, run on the drawn `<svg>` and the card around it beside the Scene's audits (which
 * need no DOM). MeasuredMount registers both.
 */
import { ADVANCE_TOLERANCE_PX, MIN_TARGET_PX, MIN_TEXT_PX, plusAfterFigure, type DrawnRun } from '../kit/audit'
import type { Box } from '../kit/scene'

/** A pointer target's box as the page lays it out (CSS px). */
export interface TargetBox {
  key: string
  x0: number
  y0: number
  x1: number
  y1: number
}

/** The distance from a point to a box (0 inside it). */
function distToBox(x: number, y: number, b: TargetBox): number {
  const dx = Math.max(b.x0 - x, 0, x - b.x1)
  const dy = Math.max(b.y0 - y, 0, y - b.y1)
  return Math.hypot(dx, dy)
}

/**
 * WCAG 2.5.8 (target size, minimum): a target of 24 × 24 px or more passes; a smaller one passes only by the spacing
 * exception, where a 24 px circle centred on its box meets no other target and no other undersized target's circle
 * (circles that only touch do not meet).
 */
export function targetProblems(targets: readonly TargetBox[]): string[] {
  const problems: string[] = []
  const r = MIN_TARGET_PX / 2
  const small = (b: TargetBox): boolean => b.x1 - b.x0 < MIN_TARGET_PX - 0.01 || b.y1 - b.y0 < MIN_TARGET_PX - 0.01
  const centre = (b: TargetBox): [number, number] => [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]
  for (const u of targets) {
    if (!small(u)) continue
    const [cx, cy] = centre(u)
    const meets = targets.filter((t) => t !== u && (distToBox(cx, cy, t) < r - 1e-9 || (small(t) && Math.hypot(cx - centre(t)[0], cy - centre(t)[1]) < 2 * r - 1e-9)))
    if (meets.length)
      problems.push(`target: ${u.key} is ${(u.x1 - u.x0).toFixed(1)} × ${(u.y1 - u.y0).toFixed(1)} px (≥ ${MIN_TARGET_PX}) and its ${MIN_TARGET_PX} px circle meets ${meets.map((t) => t.key).join(', ')}`)
  }
  return problems
}

/** The ellipsis (DESIGN §2.2: a text never gets one; a text that does not fit is dropped or shortened by its ladder). */
const ELLIPSIS = '\u2026'
const SVG_NS = 'http://www.w3.org/2000/svg'

/** An element's own text (its text nodes', not its children's), trimmed. */
function ownText(e: Element): string {
  let s = ''
  for (const c of e.childNodes) if (c.nodeType === 3) s += c.textContent ?? ''
  return s.trim()
}

/** Not drawn: visually hidden (`.visually-hidden`, the spoken list) or not rendered (the `hidden` attribute). */
const isHidden = (e: Element): boolean => e.hasAttribute('hidden') || (e.getAttribute('class') ?? '').split(/\s+/).includes('visually-hidden')

/** The text an element draws: its subtree's text outside `.visually-hidden`, `[hidden]` and any `<svg>`, trimmed. */
function drawnText(e: Element): string {
  let s = ''
  const walk = (n: Element): void => {
    for (const c of n.childNodes)
      if (c.nodeType === 3) s += c.textContent ?? ''
      else if (c.nodeType === 1 && (c as Element).namespaceURI !== SVG_NS && !isHidden(c as Element)) walk(c as Element)
  }
  walk(e)
  return s.trim()
}

/**
 * The card's HTML around the drawing (the title row, the note, the rule line, `Withheld`; not the `<svg>`, which the
 * drawing's checks read): no text with a literal ellipsis anywhere; and where the text is drawn (not inside
 * `.visually-hidden`, the spoken list, nor `[hidden]`, a description kept for a screen reader), none under 10 px as rendered (each text node at its own element's size); and no
 * box that draws text cut: a box whose content overflows it across (`scrollWidth > clientWidth`) with `text-overflow:
 * ellipsis` shows an ellipsis, and one whose `overflow-x` is not `visible` clips; a box whose content overflows it down
 * (`scrollHeight > clientHeight`) and whose `overflow-y` is not `visible` clips too. The cut is read on the box, whose
 * text may lie in inline children (the rule line's `.inst-rl-what` clips the spans its rung is written in; an inline
 * box has no scroll size of its own).
 */
function cardProblems(card: Element): string[] {
  const problems: string[] = []
  const walk = (e: Element, drawn: boolean): void => {
    if (e.namespaceURI === SVG_NS) return
    const shown = drawn && !isHidden(e)
    const text = ownText(e)
    if (text.includes(ELLIPSIS)) problems.push(`ellipsis: “${text}” is written with an ellipsis`)
    if (shown) {
      const cs = getComputedStyle(e)
      if (text && parseFloat(cs.fontSize) < MIN_TEXT_PX - 1e-9) problems.push(`small: “${text}” renders at ${cs.fontSize}`)
      const across = e.scrollWidth > e.clientWidth
      const down = e.scrollHeight > e.clientHeight
      const all = across || down ? drawnText(e) : ''
      if (all && across && cs.textOverflow === 'ellipsis') problems.push(`ellipsis: “${all}” is cut with text-overflow: ellipsis`)
      if (all && across && cs.overflowX !== 'visible') problems.push(`clipped: “${all}” is cut by its box (${e.scrollWidth} px of text in ${e.clientWidth} px)`)
      if (all && down && cs.overflowY !== 'visible') problems.push(`clipped: “${all}” is cut by its box below (${e.scrollHeight} px of text in ${e.clientHeight} px)`)
    }
    for (const c of e.children) walk(c, shown)
  }
  walk(card, true)
  return problems
}

/** A box of the page (a DOMRect) as the kit's. */
const boxOf = (r: { x: number; y: number; width: number; height: number }): Box => ({ x0: r.x, y0: r.y, x1: r.x + r.width, y1: r.y + r.height })

/**
 * The drawn texts the `+N` guard reads (SCOPE C86; IK.md §7): each `<text>` of the drawing at its box (its words
 * without its `<title>`), and each text node of the card's HTML (not the `<svg>`) at the boxes of its first and last
 * lines, read by a `Range` over it; none inside `.visually-hidden` or `[hidden]`, and none with no box (not drawn).
 */
function drawnRuns(svg: Element, card: Element | null): DrawnRun[] {
  const runs: DrawnRun[] = []
  const add = (text: string, rects: readonly { x: number; y: number; width: number; height: number }[], of: Element): void => {
    const lines = rects.filter((r) => r.width > 0 && r.height > 0)
    if (!text.trim() || lines.length === 0) return
    runs.push({ text, first: boxOf(lines[0]!), last: boxOf(lines[lines.length - 1]!), size: parseFloat(getComputedStyle(of).fontSize) || 0 })
  }
  const inSvg = (e: Element): void => {
    for (const c of e.children)
      if (isHidden(c)) continue
      else if (c.localName === 'text') add([...c.childNodes].map((n) => (n.nodeType === 1 && (n as Element).localName === 'title' ? '' : (n.textContent ?? ''))).join(''), [c.getBoundingClientRect()], c)
      else inSvg(c)
  }
  const inHtml = (e: Element): void => {
    for (const n of e.childNodes)
      if (n.nodeType === 3) {
        const range = e.ownerDocument.createRange()
        range.selectNodeContents(n)
        add(n.textContent ?? '', [...range.getClientRects()], e)
      } else if (n.nodeType === 1 && (n as Element).namespaceURI !== SVG_NS && !isHidden(n as Element)) inHtml(n as Element)
  }
  inSvg(svg)
  if (card) inHtml(card)
  return runs
}

/**
 * Each `<text data-w>`'s rendered advance against the layout's (0.25 px), tabular figures on every text with a digit,
 * no text under 10 px as rendered, no inline `font` shorthand, no text or `<title>` with an ellipsis, every hit
 * target 24 px or spaced as WCAG 2.5.8 allows, and in a grid drawing every hit target in a row; then, given the card
 * the drawing is in, the card's HTML text (`cardProblems`); and no drawn `+N` note after a figure on its line, in the
 * drawing or the card (`plusAfterFigure`, SCOPE C86).
 */
export function domAudit(svg: SVGSVGElement, card: Element | null = null): string[] {
  const problems: string[] = []
  for (const t of svg.querySelectorAll<SVGTextElement>('text[data-w]')) {
    const want = Number(t.dataset.w)
    const got = t.getComputedTextLength()
    if (Math.abs(got - want) > ADVANCE_TOLERANCE_PX) problems.push(`advance: “${t.textContent ?? ''}” renders ${got.toFixed(2)} px, laid out at ${want.toFixed(2)} px`)
    const cs = getComputedStyle(t)
    if (/\d/.test(t.textContent ?? '') && !cs.fontVariantNumeric.includes('tabular-nums')) problems.push(`tnum: “${t.textContent ?? ''}” is not set in tabular figures`)
    if (parseFloat(cs.fontSize) < MIN_TEXT_PX - 1e-9) problems.push(`small: “${t.textContent ?? ''}” renders at ${cs.fontSize}`)
  }
  for (const t of svg.querySelectorAll('text, title')) if ((t.textContent ?? '').includes(ELLIPSIS)) problems.push(`ellipsis: “${t.textContent ?? ''}” is written with an ellipsis`)
  for (const el of svg.querySelectorAll<SVGElement>('[style]')) if (/(^|;)\s*font\s*:/.test(el.getAttribute('style') ?? '')) problems.push(`font shorthand on <${el.tagName}>`)
  const targets = [...svg.querySelectorAll<SVGGraphicsElement>('[data-hit]')].map((h): TargetBox => {
    const r = h.getBoundingClientRect()
    return { key: h.dataset.hit ?? '', x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }
  })
  problems.push(...targetProblems(targets))
  if (svg.getAttribute('role') === 'grid') for (const h of svg.querySelectorAll('[data-hit]')) if (h.parentElement?.getAttribute('role') !== 'row') problems.push(`grid: ${h.getAttribute('data-hit') ?? ''} is in no row`)
  if (card) problems.push(...cardProblems(card))
  // the boxes are read only where some text holds a `+` before a figure (most drawings draw none)
  if (/\+[0-9०-९]/u.test(`${svg.textContent ?? ''} ${card?.textContent ?? ''}`)) problems.push(...plusAfterFigure(drawnRuns(svg, card)))
  return problems
}
