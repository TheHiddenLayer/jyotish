/**
 * The rule line's fit and the card's text runs (docs/spec/redesign/IK.md §11), mounted with React's client renderer on
 * the fake document (./fixtures/fakeDom.ts), in the app's provider, whose layout this file models for the line alone
 * (instruments.css): a line that is rendered (in the document, under no `display: none`) is `lineW` wide; each item but
 * the `what` box is its drawn words at the test measure with a tag's padding (`chipPad`), a 13 px icon and gap and the
 * 15 px separator between two checks; the `what` box (flex 0 1 auto) is its drawn words' width, or the room the items
 * and the 6 px gaps leave where that is less; the checks' left margin (auto) is the line's free space; an element not
 * rendered has no box. The ResizeObserver is the browser's: at a frame (`frame()`) each observer hears of the elements
 * it watches whose width changed since its last report, an element first from no width.
 *
 * - the ladder, in SCOPE C72's give-way order (the citation outranks the tags and the checks): the full line; the
 *   checks folded behind the first (`7 BAV totals ✓ · 2 more ✓`), then as their count; the tags' short forms, then
 *   moved to the title; the source to the title, the tags drawn again beside `what` where they fit (in their words,
 *   short, or moved); `what` short, the tags likewise; `Rule` alone; each rung kept only where `Rule · <what>` fits the
 *   room the line leaves it, the free space before the checks included; two neighbouring tags stand 3 px apart beyond
 *   the gap (the prototype's `.tag + .tag`), room the fit reads; the e2e helpers' reader of the room (`ruleRoom`) reads
 *   the fit's room on the same line;
 * - a tag's kind is said in words before it and the checks after `checks:` (visually hidden items out of the line's
 *   flow, which neither the fit nor `ruleRoom` counts); a convention's or modern chip is drawn in a dashed ring;
 * - the tags follow `Rule · <what>` and the checks stand at the line's end (instruments.css); the fold's and the
 *   count's figures are the display's numerals; a Devanagari run is tagged `sa-Deva` and measured in its own face;
 *   the dots of `Rule · <what> · <source>` are `--text-4` spans between word spaces; a check's label is set at 500;
 * - the rung on screen is the one a fresh mount picks in the same layout, whatever the path: a new width, a tab hidden
 *   and shown (its host attached after the content's layout effects, as the shell did before SCOPE C147), the rule
 *   changed while hidden, a neighbour grown; two checks of one name leave no check behind (the reporters' strata and
 *   kāraka cases);
 * - a screen reader hears every check, folded or not, and each check (holding too) has its words in its title;
 * - a tag of kind `unverified` is the shared Badge (W6) with the tag's title; its drawn neighbour is the tag before it
 *   while the rung draws that tag, else the `what` box: the citation on every rung that draws the source (SCOPE C102);
 *   a wordless Badge goes to the title with the tag before it, so it never stands after the `what` box (SCOPE C144),
 *   its title a further sentence inside that tag's brackets (SCOPE C154);
 * - a tag's and a check's words, and the card's title, are one inline element (a flex item keeps its inner spaces);
 *   the spoken list's and the withheld sentence's Devanagari runs are tagged `sa-Deva` and IAST words `sa-Latn`; the
 *   list stays in the tree whatever drawing points at it (`useSpokenListId`, its details);
 * - every mounted card of one surface and instrument shows the one collapsed state, and a press is reported to its host.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act, Activity, createElement, useLayoutEffect, useState, type ReactElement, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { createRoot } from 'react-dom/client'
import type { JyotishApi } from '@shared/api'
import type { Numerals } from '@shared/format'
import { DEFAULT_CALC_SETTINGS, DEFAULT_DISPLAY_SETTINGS } from '@shared/settings'
import { fail, pass, pendingCheck, type CheckResult } from '../../../../src/renderer/src/instruments/kit/checks'
import { pendingText } from '../../../../src/renderer/src/instruments/kit/pending'
import { movedTagsSaid, movedTagsText, RULE_IN_FORCE, ruleInForce, ruleLadder, ruleRuns, ruleSaid, rungTags, tagKindWords, tagSaid, type ChecksForm, type RuleRung, type RuleTag, type TagsForm } from '../../../../src/renderer/src/instruments/kit/rule'
import { testTextWidth } from '../../../../src/renderer/src/model/layout'
import { FakeElement, installDom, type Dom, type FakeNode } from './fixtures/fakeDom'
import { actNow, renderInto, type Rendered } from './fixtures/render'

type El = ReactElement
type Rule = { what: string; whatShort?: string | readonly string[]; whatSaid?: string; source: string; tags?: readonly RuleTag[]; checks: readonly CheckResult[] }
let RuleLine: (p: Rule) => El
let ruleWidth: (rung: string | null) => number
let roomOf: (line: FakeElement) => { w: number; room: number } | null
let InstrumentCard: (p: Record<string, unknown>) => El
let useSpokenListId: () => string | undefined
let Withheld: (p: { check: CheckResult; companionWhere: 'below' }) => El
let AppProvider: (p: { api: JyotishApi; mock: boolean; initialSettings: unknown; children: ReactNode }) => El
// kit/measure reads the DOM library, which this test project does not type: imported at run time, typed here
let DEVA_EM: number
let kitMeasure: (text: string, size: number, weight: 400 | 500 | 600, family?: 'ui' | 'deva') => number
let wordGap: (size: number, weight?: 400 | 500 | 600, family?: 'ui' | 'deva') => number
/** The icons' paths (components/Icon), to read which icon a check draws. */
let ICON_PATH: Readonly<Record<'check' | 'x' | 'hourglass', string>>

beforeAll(async () => {
  ;({ RuleLine, ruleWidth, roomOf } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/RuleLine' + '.tsx')) as {
    RuleLine: typeof RuleLine
    ruleWidth: typeof ruleWidth
    roomOf: typeof roomOf
  })
  ;({ AppProvider } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/state' + '.tsx')) as { AppProvider: typeof AppProvider })
  ;({ DEVA_EM, kitMeasure, wordGap } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/kit/measure' + '.ts')) as {
    DEVA_EM: number
    kitMeasure: typeof kitMeasure
    wordGap: typeof wordGap
  })
  ;({ InstrumentCard } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/InstrumentCard' + '.tsx')) as { InstrumentCard: typeof InstrumentCard })
  ;({ useSpokenListId } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/MeasuredMount' + '.tsx')) as { useSpokenListId: typeof useSpokenListId })
  ;({ Withheld } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/ui/Withheld' + '.tsx')) as { Withheld: typeof Withheld })
  ;({ ICON_PATHS: ICON_PATH } = (await import(/* @vite-ignore */ '../../../../src/renderer/src/components/Icon' + '.tsx')) as { ICON_PATHS: typeof ICON_PATH })
}, 60_000)

/** Kakṣyā's rule line at 1280 (S10's report): two variant tags and three checks. */
const CHECKS: CheckResult[] = [pass('SAV', 'SAV sum 337'), pass('BAV', '7 BAV totals'), pass('Kakṣyā', '1 × 96 kakṣyā')]
const RULE = {
  what: 'Kakṣyā 8 × 3°45′ in the order Sa Ju Ma Su Ve Me Mo As',
  whatShort: 'Kakṣyā 8 × 3°45′',
  source: 'transits §6.1',
  tags: [
    { text: 'BAV bphs', kind: 'variant' as const },
    { text: 'glyph digit', short: 'digit', kind: 'variant' as const },
  ],
  checks: CHECKS,
}

/**
 * The Varga Strata's rule line under an unknown time (instruments/strata: `frameWords`, `RULE_SOURCE`, the set and
 * grading tags, the four checks, two of them named `Unknown time`), for the set `set` (S9's report).
 */
const strata = (set: string): Rule => ({
  what: 'Viṃśopaka = sum of weight × viśva / 20 · area = the day’s lowest points',
  whatShort: 'Viṃśopaka = sum of weight × viśva / 20',
  source: 'BPHS 7.17–27',
  tags: [
    { text: `set\u00A0${set}`, kind: 'variant' },
    { text: 'grading\u00A0BPHS\u00A07.26–27', kind: 'variant', title: 'Bands of BPHS 7.26–27' },
  ],
  checks: [pass('Viṃśopaka', 'weights sum to 20'), pass('Points', 'points sum to score'), pass('Unknown time', 'viśva day range'), pass('Unknown time', 'no noon area')],
})
const SETS = ['Ṣaḍvarga', 'Saptavarga', 'Daśavarga']
/** The strata card's rule line width at 1280, 1366 and 1440 × 800: the card (929, 1015, 1089 px) less its 16 px padding each side. */
const WINDOWS = [
  { window: 1280, w: 897 },
  { window: 1366, w: 983 },
  { window: 1440, w: 1057 },
]

/** The Kāraka Ladder's rule line under the seven-kāraka scheme with no PiK (instruments/karaka: `ruleWhat`, `ruleTags`, S11's report). */
const KARAKA_SEVEN: Rule = {
  what: 'Rank by degrees advanced in sign · Rāhu and Ketu excluded',
  whatShort: 'Rank by degrees advanced in sign',
  source: 'BPHS 32.3–8',
  tags: [
    { text: '7 kārakas, no PiK', kind: 'variant', title: 'Seven cara kārakas, no Pitṛkāraka; Rāhu not included.' },
    { text: 'Unverified', kind: 'unverified', title: 'the seven-kāraka scheme is unverified' },
    { text: 'kārakāṃśa: Narasimha Rao', kind: 'variant', title: 'The kārakāṃśa as P. V. R. Narasimha Rao defines it' },
  ],
  checks: [pass('Day', 'holders tile the day'), pass('Ranks', 'ranks follow advancement'), pass('Ties', 'ties flagged')],
}

/**
 * The Strands' rule line at a known time under the defaults as it stood before SCOPE C118 (instruments/strands:
 * `ruleWhat`, `SPLIT_SHORT`, `RULE_SOURCE`, `ruleTags`; S14's runs S14-w5-v1-r1 and S14-w5-close-r1, line 535): the
 * split's Badge first, heard with the convention it qualifies, then the settings in force as one tag, and three checks.
 * `ruleTags` no longer returns that line: C118 moved the split's Badge to the note line, beside its own words. The kit's
 * line is unchanged (C118), so the fixture still tests how the kit lays out and names a Badge before the citation.
 */
const STRANDS: Rule = {
  what: 'Longitude ↑ · centred on natal Candra · 1 px = 0.84° · BAV width split at 4',
  whatShort: 'BAV split at 4',
  source: 'Phaladīpikā 26 (gocara)',
  tags: [
    { text: 'BAV\u00A0split\u00A0at\u00A04', kind: 'unverified', title: 'A convention, unverified: the strand widths split the BAV at 4 of 8 bindus.' },
    { text: 'nodes:\u00A0mean\u00A0·\u00A0Sāṛhe\u00A0Sātī:\u00A0by\u00A0sign', short: 'settings', kind: 'variant', title: 'Settings in force.' },
  ],
  checks: [pass('Nodes', 'Ke = Ra + 180°'), pass('Series', 'Series'), pass('Stations', 'stations = ledger')],
}

/** The drawn words of an element (not a visually hidden one's, not an icon's). */
function drawn(e: FakeElement): string {
  if ((e.getAttribute('class') ?? '').split(' ').includes('visually-hidden') || e.localName === 'svg') return ''
  return e.childNodes.map((c) => (c instanceof FakeElement ? drawn(c) : c.textContent)).join('')
}
const cls = (e: FakeNode | null): string[] => (e instanceof FakeElement ? (e.getAttribute('class') ?? '').split(' ') : [])
const all = (e: FakeElement): FakeElement[] => [e, ...e.children.flatMap(all)]

let dom: Dom
/** The line's width while it is rendered. */
let lineW = 0
/** A tag chip's padding and ring, both sides together (instruments.css `.inst-tag`); a test widens it, as a new style may. */
let chipPad = 8
/** The display's numerals of the app the next render mounts. */
let numerals: Numerals = 'latin'
/** The checks' left padding (instruments.css `.inst-rl-checks`): with the line's gap, 12 px between the rule and them. */
const CHECKS_PAD = 6
/** The width of an item of the line as the CSS lays it out (the model this file stands in for). */
function itemW(e: FakeElement): number {
  const chips = all(e).filter((x) => cls(x).includes('inst-tag') || cls(x).includes('badge')).length
  const icons = all(e).filter((x) => x.localName === 'svg').length
  const checks = all(e).filter((x) => cls(x).includes('inst-rl-chk')).length
  const pad = cls(e).includes('inst-rl-checks') ? CHECKS_PAD : 0
  return testTextWidth(drawn(e), 10, 400) + chipPad * chips + 13 * icons + 15 * Math.max(0, checks - 1) + pad
}
/** Whether an element is rendered: in the document, under no `display: none` (an <Activity> hides its content so). */
function rendered(e: FakeElement): boolean {
  if (!e.isConnected) return false
  for (let n: FakeNode | null = e; n instanceof FakeElement; n = n.parentNode) if (n.style.display === 'none') return false
  return true
}
/** The line an element is or is an item of, else null (laid out by the fake document's own rules). */
const lineOf = (e: FakeElement): FakeElement | null => (cls(e).includes('inst-rule') ? e : cls(e.parentNode).includes('inst-rule') ? (e.parentNode as FakeElement) : null)
const isTag = (e: FakeNode | null): boolean => cls(e).includes('inst-tag') || cls(e).includes('inst-rl-badge')
/** A visually hidden child of the line (a tag's kind in words): position absolute, out of the flow, no item of the line. */
const outOfFlow = (e: FakeElement): boolean => cls(e).includes('visually-hidden')
/** A tag's left margin (instruments.css `:is(.inst-tag, .inst-rl-badge) ~ :is(…)`): 3 px after an earlier tag, else 0. */
function tagMargin(e: FakeElement): number {
  const line = e.parentNode instanceof FakeElement ? e.parentNode : null
  const before = line ? line.children.slice(0, line.children.indexOf(e)) : []
  return isTag(e) && before.some(isTag) ? 3 : 0
}
/** The room a line leaves its `what` box: its width less the other items with their margins and the 6 px gaps between all of them. */
function roomIn(line: FakeElement): number {
  const others = line.children.filter((c) => !cls(c).includes('inst-rl-what') && !outOfFlow(c))
  return Math.max(0, lineW - others.reduce((a, c) => a + itemW(c) + tagMargin(c) + 6, 0))
}
/** The width this file lays an element of a line out at (0 not rendered), null for any other element. */
function widthOf(e: FakeElement): number | null {
  const line = lineOf(e)
  if (!line) return null
  if (!rendered(e)) return 0
  if (e === line) return lineW
  if (!cls(e).includes('inst-rl-what')) return itemW(e)
  // flex 0 1 auto: as wide as its words, shrunk to the room where that is less
  return Math.min(itemW(e), roomIn(line))
}
/** The line's free space, which lies before the checks (their `margin-left: auto`). */
function freeIn(line: FakeElement): number {
  const what = line.children.find((c) => cls(c).includes('inst-rl-what'))
  return what ? roomIn(line) - (widthOf(what) ?? 0) : 0
}

/** The observers made, each with the width it last reported of each element it watches. */
type Report = { target: FakeElement; contentRect: { width: number } }
const observers = new Set<{ cb: (entries: Report[]) => void; last: Map<FakeElement, number> }>()
/**
 * One frame's resize reports, as the browser gives them after layout: each observer hears of the elements it watches
 * whose width is not the one it last reported (an element first watched counts from no width), again while a report
 * changes the layout; returns the reports given.
 */
function frame(): number {
  let reports = 0
  for (let depth = 0; depth < 20; depth++) {
    let n = 0
    actNow(() => {
      for (const o of [...observers]) {
        const changed = [...o.last].filter(([e, w]) => (widthOf(e) ?? 0) !== w).map(([e]) => e)
        for (const e of changed) o.last.set(e, widthOf(e) ?? 0)
        if (changed.length) {
          n++
          o.cb(changed.map((target) => ({ target, contentRect: { width: widthOf(target) ?? 0 } })))
        }
      }
    })
    if (n === 0) return reports
    reports += n
  }
  throw new Error('ResizeObserver loop: the reports did not settle in 20 rounds')
}

let restore: () => void
beforeEach(() => {
  dom = installDom()
  lineW = 0
  chipPad = 8
  ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    readonly last = new Map<FakeElement, number>()
    constructor(readonly cb: (entries: Report[]) => void) {
      observers.add(this)
    }
    observe(e: FakeElement): void {
      this.last.set(e, 0)
    }
    unobserve(e: FakeElement): void {
      this.last.delete(e)
    }
    disconnect(): void {
      this.last.clear()
      observers.delete(this)
    }
  }
  dom.styleOf((e): Record<string, string> => {
    if (cls(e).includes('inst-rule')) return { columnGap: '6px' }
    // the auto margin as the browser reports it: the free space in px
    const line = lineOf(e)
    if (line && line !== e && isTag(e)) return { marginLeft: `${tagMargin(e)}px` }
    return cls(e).includes('inst-rl-checks') && line && rendered(e) ? { marginLeft: `${freeIn(line)}px` } : {}
  })
  numerals = 'latin'
  const box = FakeElement.prototype.getBoundingClientRect
  const rects = FakeElement.prototype.getClientRects
  FakeElement.prototype.getBoundingClientRect = function (this: FakeElement) {
    const w = widthOf(this)
    if (w === null) return box.call(this)
    const h = rendered(this) ? 18 : 0
    return { x: 0, y: 0, width: w, height: h, left: 0, top: 0, right: w, bottom: h }
  }
  FakeElement.prototype.getClientRects = function (this: FakeElement) {
    if (lineOf(this) === null) return rects.call(this)
    return rendered(this) ? [{ x: 0, y: 0, width: widthOf(this)!, height: 18 }] : []
  }
  restore = () => {
    FakeElement.prototype.getBoundingClientRect = box
    FakeElement.prototype.getClientRects = rects
  }
})
afterEach(() => {
  restore()
  observers.clear()
  dom.uninstall()
})

/** A line as set: the `what` words shown, the room the line leaves them, the tags' words, the checks' drawn words, the screen reader's words. */
function read(line: FakeElement = dom.container.children[0]!): { what: string; room: number; tags: string[]; checks: string; heard: string; titles: (string | null)[] } {
  const what = line.children[0]!
  const checks = line.children.find((c) => cls(c).includes('inst-rl-checks'))
  return {
    what: drawn(what),
    room: roomIn(line),
    tags: line.children.filter((c) => cls(c).includes('inst-tag') || cls(c).includes('inst-rl-badge')).map(drawn),
    checks: checks ? drawn(checks) : '',
    heard: checks
      ? all(checks)
          .filter((x) => cls(x).includes('visually-hidden'))
          .map((x) => x.textContent)
          .join('|')
      : '',
    titles: all(line)
      .filter((x) => cls(x).includes('inst-rl-chk'))
      .map((x) => x.getAttribute('title')),
  }
}
/** A line as set, its items in order (each as the line draws it), for comparing two lines. */
const setAs = (line: FakeElement): { items: string[]; checks: number } => ({
  items: line.children.map((c) => `${cls(c)[0]}:${drawn(c)}`),
  checks: all(line).filter((x) => cls(x).includes('inst-rl-chk')).length,
})
/**
 * The line's words as the accessibility tree reads them (Chromium's name from content): every text but an
 * `aria-hidden` subtree's or an icon's, the visually hidden included, a space between the items of a flex box (the
 * line, the checks, a check), each run of spaces one.
 */
function heardLine(line: FakeElement): string {
  const flex = (e: FakeElement): boolean => ['inst-rule', 'inst-rl-checks', 'inst-rl-chk'].some((c) => cls(e).includes(c))
  const text = (e: FakeElement): string =>
    e.getAttribute('aria-hidden') === 'true' || e.localName === 'svg' ? '' : e.childNodes.map((c) => (c instanceof FakeElement ? text(c) : c.textContent)).join(flex(e) ? ' ' : '')
  return text(line).replace(/\s+/g, ' ').trim()
}
/** An element in the app's provider (the line reads the display's numerals). */
const inApp = (el: El): El =>
  createElement(AppProvider, {
    api: {} as JyotishApi,
    mock: true,
    initialSettings: { calc: DEFAULT_CALC_SETTINGS, display: { ...DEFAULT_DISPLAY_SETTINGS, format: { ...DEFAULT_DISPLAY_SETTINGS.format, numerals } } },
    children: el,
  })
const mount = (p: Rule): Rendered => {
  const r = renderInto(dom)
  r.render(inApp(createElement(RuleLine, p)))
  frame()
  return r
}
const resize = (w: number): void => {
  lineW = w
  frame()
}
/** The line a fresh mount sets for `p` at the current width, in a container of its own in the document. */
function fresh(p: Rule): { items: string[]; checks: number } {
  const box = dom.document.createElement('div')
  dom.document.body.appendChild(box)
  const root = createRoot(box as unknown as Element)
  act(() => root.render(inApp(createElement(RuleLine, p))))
  frame()
  const out = setAs(box.children[0]!)
  act(() => root.unmount())
  box.parentNode!.removeChild(box)
  return out
}
/** `Rule · <what>` fits the room the line leaves it (`Rule` is never cut while a rung remains). */
function fits(line: FakeElement): boolean {
  const s = read(line)
  return ruleWidth(s.what === 'Rule' ? null : s.what.slice('Rule · '.length)) <= s.room + 1e-9
}

/** The host of the last tab made (a hidden tab's is out of the document). */
let tabHost: FakeElement | null = null
/**
 * A chart tab as the shell kept one before SCOPE C147 (AppShell `TabPane`): its content in a host element of its own (a
 * portal), hidden in <Activity> and out of the document while the tab does not show; the host is attached in a layout
 * effect, after the content's own. The shell now attaches it before them (`HostAttach`, U1); the later attach is the
 * harder case for the line, which then waits for its observer's first report, so the fake keeps it.
 */
function Tab({ active, children }: { active: boolean; children: ReactNode }): El {
  const [host] = useState(() => (tabHost = dom.document.createElement('div')))
  useLayoutEffect(() => {
    if (!active) return
    dom.document.body.appendChild(host)
    return () => {
      host.parentNode?.removeChild(host)
    }
  }, [active, host])
  return createPortal(createElement(Activity, { mode: active ? 'visible' : 'hidden', children }), host as unknown as Element)
}
/** Renders `p`'s line in a tab, shown or not, then runs a frame; returns the tab's line. */
function inTab(r: Rendered, p: Rule, active: boolean): FakeElement {
  r.render(inApp(createElement(Tab, { active, children: createElement(RuleLine, p) })))
  frame()
  return all(tabHost!).find((x) => cls(x).includes('inst-rule'))!
}

/** Two rungs alike (a rung's tags may be `{ kept: k }`). */
const sameRung = (a: RuleRung, b: RuleRung): boolean => JSON.stringify(a) === JSON.stringify(b)
/**
 * The words the line draws for `p`'s tags in a form, as this file reads the rule (IK.md §11): an unverified tag the
 * Badge's `Unverified` in every form, save a wordless one directly after a tag the form moves, which goes with that tag
 * (SCOPE C144); the others in their words, their short forms, the first `kept` short, or none.
 */
function tagWordsIn(p: Rule, form: TagsForm): string[] {
  const tags = p.tags ?? []
  const moving = tags.filter((t) => t.kind !== 'unverified')
  const kept = form === 'full' || form === 'short' ? moving.length : form === 'none' ? 0 : form.kept
  const drawn = (t: RuleTag): boolean => t.kind === 'unverified' || moving.indexOf(t) < kept
  return tags.flatMap((t, i) => {
    if (t.kind === 'unverified') {
      const host = i > 0 && t.text === 'Unverified' ? tags[i - 1]! : null
      return host === null || drawn(host) ? ['Unverified'] : []
    }
    if (!drawn(t)) return []
    return [form === 'full' ? t.text : (t.short ?? t.text)]
  })
}
/**
 * The rung a line is set at, read from what it draws: `p`'s tags in their words, their short forms, the first `k` of
 * those that move drawn short (the rest moved to the title), or all moved.
 */
function rungAt(p: Rule, line: FakeElement = dom.container.children[0]!): RuleRung {
  const s = read(line)
  const n = (p.tags ?? []).filter((t) => t.kind !== 'unverified').length
  const forms: TagsForm[] = ['full', 'short', ...Array.from({ length: Math.max(0, n - 1) }, (_, j) => ({ kept: n - 1 - j })), 'none']
  const form = forms.find((f) => JSON.stringify(tagWordsIn(p, f)) === JSON.stringify(s.tags))
  expect(form, `the tags drawn [${s.tags.join('] [')}] are a form of the rule's`).toBeDefined()
  const checks: ChecksForm = /^\S+ checks$/u.test(s.checks) ? 'count' : / more$/.test(s.checks) ? 'first' : 'all'
  return { what: s.what === 'Rule' ? null : s.what.slice('Rule · '.length), tags: form!, checks }
}
/**
 * The rungs `p`'s line is set at as it narrows from `from` to `to` px by `step`, each once, in order; at each width
 * `Rule · <what>` fits its room, a rung that moves the tags to the title draws none but each Unverified Badge that
 * stays (`tagWordsIn`: a wordless one goes with its tag, SCOPE C144), whose word is `Unverified`, and each new rung is
 * the one a fresh mount sets.
 */
function walk(p: Rule, from: number, to: number, step: number): RuleRung[] {
  lineW = from
  const r = mount(p)
  const line = dom.container.children[0]!
  const seen: RuleRung[] = []
  for (let w = from; w >= to; w -= step) {
    resize(w)
    const at = rungAt(p, line)
    expect(fits(line), `Rule · <what> fits at ${w} px`).toBe(true)
    if (at.tags === 'none') expect(read(line).tags, `at ${w} px`).toEqual(tagWordsIn(p, 'none'))
    const last = seen.at(-1)
    if (!last || !sameRung(last, at)) {
      seen.push(at)
      expect(setAs(line), `the rung at ${w} px`).toEqual(fresh(p))
    }
  }
  r.unmount()
  return seen
}

/** `seen` is in the ladder's order, each rung of it once: a subsequence of `ladder` from its first rung to its last. */
function inLadderOrder(seen: readonly RuleRung[], ladder: readonly RuleRung[]): void {
  const at = seen.map((r) => ladder.findIndex((x) => sameRung(x, r)))
  expect(at.every((i, k) => i >= 0 && (k === 0 || i > at[k - 1]!)), JSON.stringify(at)).toBe(true)
  expect(at[0]).toBe(0)
  expect(at.at(-1)).toBe(ladder.length - 1)
}

describe('the rule line’s fit ladder (SCOPE C72’s order)', () => {
  it('its data, its ladder and the pending words come from kit modules with no DOM or JSX (a model under the node typecheck imports them)', () => {
    expect(pendingText('Links')).toBe('Links: computing')
    expect(ruleLadder({ what: 'w', source: 's', checks: [] })[0]).toEqual({ what: 'w · s', tags: 'full', checks: 'all' })
  })

  it('lists its rungs widest first, the citation outranking the tags and the checks: the checks folded, then counted; the tags short, then to the title one at a time from the last, then all; the source to the title; `what` short; `Rule` alone', () => {
    const cited = `${RULE.what} · ${RULE.source}`
    // once the source is in the title, each `what` tries the tags in their words, short, the last moved, all moved
    expect(ruleLadder(RULE)).toEqual([
      { what: cited, tags: 'full', checks: 'all' },
      { what: cited, tags: 'full', checks: 'first' },
      { what: cited, tags: 'full', checks: 'count' },
      { what: cited, tags: 'short', checks: 'count' },
      { what: cited, tags: { kept: 1 }, checks: 'count' },
      { what: cited, tags: 'none', checks: 'count' },
      { what: RULE.what, tags: 'full', checks: 'count' },
      { what: RULE.what, tags: 'short', checks: 'count' },
      { what: RULE.what, tags: { kept: 1 }, checks: 'count' },
      { what: RULE.what, tags: 'none', checks: 'count' },
      { what: RULE.whatShort, tags: 'full', checks: 'count' },
      { what: RULE.whatShort, tags: 'short', checks: 'count' },
      { what: RULE.whatShort, tags: { kept: 1 }, checks: 'count' },
      { what: RULE.whatShort, tags: 'none', checks: 'count' },
      { what: null, tags: 'none', checks: 'count' },
    ])
    // no short `what`: its four rungs are the long one's, left out
    expect(ruleLadder({ ...RULE, whatShort: undefined }).slice(6)).toEqual([
      { what: RULE.what, tags: 'full', checks: 'count' },
      { what: RULE.what, tags: 'short', checks: 'count' },
      { what: RULE.what, tags: { kept: 1 }, checks: 'count' },
      { what: RULE.what, tags: 'none', checks: 'count' },
      { what: null, tags: 'none', checks: 'count' },
    ])
    // no tag, no short what and one check: the source, then `Rule` alone
    expect(ruleLadder({ what: 'w', source: 's', checks: [CHECKS[0]!] })).toEqual([
      { what: 'w · s', tags: 'full', checks: 'all' },
      { what: 'w', tags: 'full', checks: 'all' },
      { what: null, tags: 'full', checks: 'all' },
    ])
    // no short tag: the tags go to the title from their words, the last first
    expect(ruleLadder({ ...RULE, tags: RULE.tags.map((t) => ({ text: t.text, kind: t.kind })) }).slice(2)).toEqual([
      { what: cited, tags: 'full', checks: 'count' },
      { what: cited, tags: { kept: 1 }, checks: 'count' },
      { what: cited, tags: 'none', checks: 'count' },
      { what: RULE.what, tags: 'full', checks: 'count' },
      { what: RULE.what, tags: { kept: 1 }, checks: 'count' },
      { what: RULE.what, tags: 'none', checks: 'count' },
      { what: RULE.whatShort, tags: 'full', checks: 'count' },
      { what: RULE.whatShort, tags: { kept: 1 }, checks: 'count' },
      { what: RULE.whatShort, tags: 'none', checks: 'count' },
      { what: null, tags: 'none', checks: 'count' },
    ])
    // three tags that move: two kept, then one, then none, before the source goes (review 2 of wave 3: the line moved
    // them all at once, the variant in force unnamed with room for it)
    const three = [...RULE.tags, { text: 'two zeros: no change', short: 'two zeros', kind: 'variant' as const }]
    expect(ruleLadder({ ...RULE, tags: three }).slice(3, 7).map((r) => r.tags)).toEqual(['short', { kept: 2 }, { kept: 1 }, 'none'])
    // one tag that moves: no rung moves one at a time
    expect(ruleLadder({ ...RULE, tags: [RULE.tags[1]!] }).slice(3, 5).map((r) => r.tags)).toEqual(['short', 'none'])
    // an Unverified Badge alone stays drawn: no rung moves it, and its `short` makes no rung (its word is `Unverified`)
    expect(ruleLadder({ ...RULE, tags: [{ text: 'Unverified', kind: 'unverified' }] }).map((r) => r.tags)).toEqual(['full', 'full', 'full', 'full', 'full', 'full'])
    expect(ruleLadder({ ...RULE, tags: [{ text: 'nodes occupy', short: 'nodes', kind: 'unverified' }] }).map((r) => r.tags)).toEqual(['full', 'full', 'full', 'full', 'full', 'full'])
    // a Badge among the tags is no tag that moves, and its `short` no short form: the one variant beside it moves alone
    expect(ruleLadder({ ...RULE, tags: [RULE.tags[0]!, { text: 'nodes occupy', short: 'nodes', kind: 'unverified' }] }).slice(2, 5)).toEqual([
      { what: cited, tags: 'full', checks: 'count' },
      { what: cited, tags: 'none', checks: 'count' },
      { what: RULE.what, tags: 'full', checks: 'count' },
    ])
  })

  it('rungTags, movedTagsText and movedTagsSaid: the tags a rung draws (on a rung that moves them the Badges and the first `kept`, a wordless Badge going with its tag: SCOPE C144), the words it moves to the title, each tag’s own title in brackets, and as they are heard, each after its kind', () => {
    const tags: RuleTag[] = [...KARAKA_SEVEN.tags!, { text: 'nodes occupy', short: 'nodes', kind: 'unverified' }]
    expect(rungTags(tags, 'full').map(({ tag, at, short }) => [tag.text, at, short])).toEqual([
      ['7 kārakas, no PiK', 0, false],
      ['Unverified', 1, false],
      ['kārakāṃśa: Narasimha Rao', 2, false],
      ['nodes occupy', 3, false],
    ])
    // the scheme's wordless Badge goes with the scheme tag it qualifies; the Badge with words of its own stays
    expect(rungTags(tags, 'none').map(({ tag, at, short }) => [tag.text, at, short])).toEqual([['nodes occupy', 3, true]])
    // the last tag that moves goes first: the first kept, short, the Badges in their places
    expect(rungTags(tags, { kept: 1 }).map(({ tag, at, short }) => [tag.text, at, short])).toEqual([
      ['7 kārakas, no PiK', 0, true],
      ['Unverified', 1, true],
      ['nodes occupy', 3, true],
    ])
    expect(movedTagsText(tags, 'short')).toBe('')
    expect(movedTagsText(tags, { kept: 1 })).toBe('kārakāṃśa: Narasimha Rao (The kārakāṃśa as P. V. R. Narasimha Rao defines it)')
    // the moved Badge a further sentence inside its tag's brackets, after the tag's title (SCOPE C154)
    expect(movedTagsText(tags, 'none')).toBe(
      '7 kārakas, no PiK (Seven cara kārakas, no Pitṛkāraka; Rāhu not included. Unverified: the seven-kāraka scheme is unverified); kārakāṃśa: Narasimha Rao (The kārakāṃśa as P. V. R. Narasimha Rao defines it)',
    )
    expect(movedTagsSaid(tags, 'short')).toBe('')
    expect(movedTagsSaid(tags, { kept: 1 })).toBe('in force: kārakāṃśa: Narasimha Rao (The kārakāṃśa as P. V. R. Narasimha Rao defines it)')
    expect(movedTagsSaid([...tags, { text: 'Cara by lord and occupants', kind: 'convention' }], 'none')).toBe(
      'in force: 7 kārakas, no PiK (Seven cara kārakas, no Pitṛkāraka; Rāhu not included. Unverified: the seven-kāraka scheme is unverified); in force: kārakāṃśa: Narasimha Rao (The kārakāṃśa as P. V. R. Narasimha Rao defines it); convention: Cara by lord and occupants',
    )
    // a Badge's title in the shared grammar (karaka/layout: `Unverified: <why>`) says it is unverified: written once, its
    // own `;` and full stop inside the brackets, never read as the separator between tags (SCOPE C154: the title read
    // `… not included.); Unverified: … the Sun to Saturn; leaving out … only.; kārakāṃśa: …`)
    const why = 'Unverified: BPHS 32.1–2 takes the kārakas from the seven grahas, the Sun to Saturn; leaving out the Pitṛkāraka is attributed by secondary sources only.'
    const shared: RuleTag[] = [tags[0]!, { text: 'Unverified', kind: 'unverified', title: why }, tags[2]!]
    expect(movedTagsText(shared, 'none')).toBe(`7 kārakas, no PiK (Seven cara kārakas, no Pitṛkāraka; Rāhu not included. ${why}); kārakāṃśa: Narasimha Rao (The kārakāṃśa as P. V. R. Narasimha Rao defines it)`)
    expect(movedTagsSaid(shared, 'none')).toBe(`in force: 7 kārakas, no PiK (Seven cara kārakas, no Pitṛkāraka; Rāhu not included. ${why}); in force: kārakāṃśa: Narasimha Rao (The kārakāṃśa as P. V. R. Narasimha Rao defines it)`)
    // each moved tag one bracketed title: the parts the `; ` join makes outside brackets are the tags, and no full stop
    // runs into one
    const tagParts = (t: string): string[] => {
      const out: string[] = []
      let depth = 0
      let from = 0
      for (let i = 0; i < t.length; i++) {
        depth += t[i] === '(' ? 1 : t[i] === ')' ? -1 : 0
        if (depth === 0 && t.startsWith('; ', i)) {
          out.push(t.slice(from, i))
          from = i + 2
        }
      }
      return [...out, t.slice(from)]
    }
    for (const [f, kinds] of [
      [movedTagsText, ''],
      [movedTagsSaid, 'in force: '],
    ] as const)
      expect(tagParts(f(shared, 'none')).map((x) => x.split(' (')[0])).toEqual([`${kinds}7 kārakas, no PiK`, `${kinds}kārakāṃśa: Narasimha Rao`])
    for (const f of [movedTagsText, movedTagsSaid]) expect(f(shared, 'none')).not.toContain('.;')
    // a tag title with no closing full stop takes one before the Badge's sentence; a tag with no title of its own has
    // the sentence alone in its brackets; a Badge with no title is the sentence `Unverified`
    expect(movedTagsText([{ ...tags[0]!, title: 'Seven cara kārakas' }, shared[1]!], 'none')).toBe(`7 kārakas, no PiK (Seven cara kārakas. ${why})`)
    expect(movedTagsText([{ text: '7 kārakas, no PiK', kind: 'variant' }, shared[1]!], 'none')).toBe(`7 kārakas, no PiK (${why})`)
    expect(movedTagsSaid([tags[0]!, { text: 'Unverified', kind: 'unverified' }], 'none')).toBe('in force: 7 kārakas, no PiK (Seven cara kārakas, no Pitṛkāraka; Rāhu not included. Unverified)')
    // a wordless Badge first, or after another Badge, qualifies no tag that moves: it stays drawn
    const lone: RuleTag[] = [{ text: 'Unverified', kind: 'unverified' }, tags[0]!]
    expect(rungTags(lone, 'none').map(({ at }) => at)).toEqual([0])
    expect(rungTags([tags[3]!, tags[1]!, tags[0]!], 'none').map(({ at }) => at)).toEqual([0, 1])
  })

  it('a tag’s kind is said in words before its own, never told by colour alone: a visually hidden sibling of the chip, the Badge’s own word for an unverified tag; the checks after `checks:`; a convention’s or modern chip in a dashed ring (review 1)', () => {
    const tags: RuleTag[] = [
      { text: 'BAV BPHS', kind: 'variant' },
      { text: 'Cara by lord and occupants', kind: 'convention' },
      { text: 'gocara aspects: K. N. Rao', kind: 'modern' },
      { text: 'Unverified', kind: 'unverified', title: 'an unverified component' },
      { text: 'nodes occupy', kind: 'unverified' },
    ]
    expect(tags.map(tagKindWords)).toEqual(['in force:', 'convention:', 'modern:', null, null])
    expect(tags.map(tagSaid)).toEqual(['in force: BAV BPHS', 'convention: Cara by lord and occupants', 'modern: gocara aspects: K. N. Rao', 'Unverified', 'Unverified: nodes occupy'])
    lineW = 3000
    const r = mount({ what: 'w', source: 's', tags, checks: CHECKS })
    const line = dom.container.children[0]!
    // the line's items in order: each hidden item's words, each chip's class and its text (its words alone)
    expect(line.children.map((c) => (cls(c).includes('visually-hidden') ? `said ${c.textContent}` : `${cls(c)[0]} ${cls(c).includes('inst-rl-checks') ? '' : c.textContent}`.trim()))).toEqual([
      'inst-rl-what Rule · w · sRule · w · s',
      'said ; in force:',
      'inst-tag BAV BPHS',
      'said ; convention:',
      'inst-tag Cara by lord and occupants',
      'said ; modern:',
      'inst-tag gocara aspects: K. N. Rao',
      'said ;',
      'inst-rl-badge Unverified',
      'said ;',
      'inst-rl-badge Unverified',
      'said : nodes occupy',
      'said ; checks:',
      'inst-rl-checks',
    ])
    // the hidden items are out of the flow: the room is the line less the drawn items only (`roomOf` reads the fit's)
    expect(roomOf(line)!.room).toBeCloseTo(roomIn(line), 9)
    r.unmount()
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    const conv = /\n\.inst-tag-convention,\n\.inst-tag-modern \{([^}]*)\}/.exec(css)?.[1] ?? ''
    expect(conv).toContain('outline: 1px dashed var(--line-strong);')
    expect(conv).toContain('outline-offset: -1px;')
    expect(conv).toContain('box-shadow: none;')
    // every tag after the first stands 3 px further, a hidden kind between them or not
    expect(css).toContain(':is(.inst-tag, .inst-rl-badge) ~ :is(.inst-tag, .inst-rl-badge) {\n  margin-left: 3px;\n}')
  })

  it('a disputed tag (S13, review 1 of wave 4) is drawn as a variant’s chip, its words saying it, and heard `disputed`, never `in force: disputed`; with other words, after `disputed:`', () => {
    const tags: RuleTag[] = [
      { text: 'disputed', kind: 'disputed', title: 'Readings differ' },
      { text: 'Disputed: BPHS 7.18–19', short: 'disputed', kind: 'disputed' },
      { text: 'BAV BPHS', kind: 'variant' },
    ]
    expect(tags.map(tagKindWords)).toEqual([null, 'disputed:', 'in force:'])
    expect(tags.map(tagSaid)).toEqual(['disputed', 'disputed: Disputed: BPHS 7.18–19', 'in force: BAV BPHS'])
    // a tag whose words are its kind's own is heard once, of any kind
    expect(tagSaid({ text: 'convention', kind: 'convention' })).toBe('convention')
    lineW = 3000
    const r = mount({ what: 'w', source: 's', tags, checks: CHECKS })
    const line = dom.container.children[0]!
    const chips = line.children.filter((c) => cls(c).includes('inst-tag'))
    expect(chips.map((c) => [cls(c), c.textContent])).toEqual([
      [['inst-tag', 'inst-tag-disputed'], 'disputed'],
      [['inst-tag', 'inst-tag-disputed'], 'Disputed: BPHS 7.18–19'],
      [['inst-tag', 'inst-tag-variant'], 'BAV BPHS'],
    ])
    expect(heardLine(line)).toContain('; disputed ; disputed: Disputed: BPHS 7.18–19 ; in force: BAV BPHS ; checks:')
    r.unmount()
    // drawn as a variant's chip: no rule of the stylesheet sets a disputed tag apart from one (its words do)
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    expect(css).not.toContain('inst-tag-disputed')
  })

  it('the rule is heard in the host’s words where it gives them (`whatSaid`): the Kakṣyā order by the lords’ names, the kāraka count `30 degrees less d`; drawn, titled and fitted as `what` (S10, S11, review 1 of wave 4)', () => {
    const kakshya: Rule = {
      what: 'Kakṣyā 8 × 3°45′ in the order Sa Ju Ma Su Ve Me Mo As',
      whatSaid: 'Kakṣyā 8 × 3°45′ in the order Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna',
      source: 'Phaladīpikā 23.16–19',
      checks: CHECKS,
    }
    expect(ruleSaid(kakshya)).toBe('Rule · Kakṣyā 8 × 3 degrees 45 minutes in the order Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon, Lagna · Phaladīpikā 23.16–19')
    expect(ruleSaid({ what: 'Rāhu counted 30° − d', whatSaid: 'Rāhu counted 30° less d', source: 'BPHS 32.3–8' })).toBe('Rule · Rāhu counted 30 degrees less d · BPHS 32.3–8')
    // none given: heard as drawn
    expect(ruleSaid({ what: 'Rāhu counted 30° − d', source: 'BPHS 32.3–8' })).toBe('Rule · Rāhu counted 30 degrees − d · BPHS 32.3–8')
    lineW = 3000
    const r = mount(kakshya)
    const line = dom.container.children[0]!
    const what = line.children[0]!
    const said = what.children.filter((c) => cls(c).includes('visually-hidden')).map((c) => c.textContent)
    expect(said[0]).toBe(ruleSaid(kakshya))
    // the hidden words name no lord by its abbreviation; the drawn words are the host's shorthand
    expect(said.join(' ')).not.toMatch(/\b(Sa|Ju|Ma|Su|Ve|Me|Mo|As)\b/)
    expect(read(line).what).toBe('Rule · Kakṣyā 8 × 3°45′ in the order Sa Ju Ma Su Ve Me Mo As · Phaladīpikā 23.16–19')
    // narrowed until the source moves to the title: the title is the drawn rule
    lineW = 260
    r.unmount()
    const narrow = mount(kakshya)
    const title = dom.container.children[0]!.children[0]!.getAttribute('title') ?? ''
    expect(title.startsWith('Rule · Kakṣyā 8 × 3°45′ in the order Sa Ju Ma Su Ve Me Mo As · Phaladīpikā 23.16–19')).toBe(true)
    expect(dom.container.children[0]!.children[0]!.children.filter((c) => cls(c).includes('visually-hidden'))[0]!.textContent).toBe(ruleSaid(kakshya))
    narrow.unmount()
  })

  it('the dot between two checks is drawn, never heard: no generated text of the kit’s stylesheet reaches the accessibility tree (review 2 of wave 4: `: holds; · ties flagged`)', () => {
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    // the `content` property alone, not `justify-content` or `align-content`
    const generated = [...css.matchAll(/(?<![\w-])content:\s*([^;]+);/g)].map((m) => m[1]!.trim())
    expect(generated.length).toBeGreaterThan(1)
    // every content that draws a glyph gives it an empty alternative (`'·' / ''`); an empty one draws nothing to hear
    expect(generated.filter((c) => c !== "''" && !/\/\s*''$/.test(c))).toEqual([])
    expect(/\.inst-rl-chk \+ \.inst-rl-chk::before \{\s*content: '·' \/ '';/.test(css)).toBe(true)
  })

  it('every part of the line is heard apart: a `;` before each tag’s kind, each Badge and the checks; each check of the full line `: holds`, a `;` after each but the last, as folded and counted; every hidden word `sr-text`, out of a mouse selection (review 2 of wave 3)', () => {
    const p: Rule = { ...KARAKA_SEVEN, tags: [...KARAKA_SEVEN.tags!, { text: 'nodes occupy', short: 'nodes', kind: 'unverified', title: 'the nodes count as occupants' }] }
    const cited = `${p.what} · ${p.source}`
    const rule = `Rule · ${cited}`
    const checksSaid = 'holders tile the day: holds; ranks follow advancement: holds; ties flagged: holds'
    lineW = 3000
    const r = mount(p)
    const line = dom.container.children[0]!
    const hidden = (): FakeElement[] => all(line).filter((x) => cls(x).includes('visually-hidden'))
    expect(rungAt(p, line)).toEqual({ what: cited, tags: 'full', checks: 'all' })
    // the full line (review 2: `BPHS 32.3–8 in force: 8 kārakas … checks: holders tile the day holds`)
    expect(heardLine(line)).toBe(
      `${rule} ; in force: 7 kārakas, no PiK ; Unverified ; in force: kārakāṃśa: Narasimha Rao ; Unverified : nodes occupy ; checks: holders tile the day : holds; ranks follow advancement : holds; ties flagged : holds`,
    )
    expect(hidden().length).toBeGreaterThan(8)
    expect(hidden().filter((x) => !cls(x).includes('sr-text')).map((x) => x.textContent)).toEqual([])
    // a pixel short of the full line: the checks folded, heard whole after `; checks:`
    resize(lineW - read(line).room + ruleWidth(cited) - 1)
    expect(rungAt(p, line).checks).toBe('first')
    expect(heardLine(line)).toBe(`${rule} ; in force: 7 kārakas, no PiK ; Unverified ; in force: kārakāṃśa: Narasimha Rao ; Unverified : nodes occupy ; checks: ${checksSaid}`)
    expect(hidden().filter((x) => !cls(x).includes('sr-text')).map((x) => x.textContent)).toEqual([])
    // `Rule` alone: the moved tags heard after the rule, each after its kind, the scheme's wordless Badge with its tag
    // (SCOPE C144), the Badge with words of its own and the counted checks apart
    resize(200)
    expect(rungAt(p, line)).toEqual({ what: null, tags: 'none', checks: 'count' })
    expect(heardLine(line)).toBe(`${rule} · ${movedTagsSaid(p.tags!, 'none')} ; Unverified : nodes occupy ; checks: ${checksSaid}`)
    expect(movedTagsSaid(p.tags!, 'none')).toContain('in force: 7 kārakas, no PiK (Seven cara kārakas, no Pitṛkāraka; Rāhu not included. Unverified: the seven-kāraka scheme is unverified); in force: kārakāṃśa')
    expect(hidden().filter((x) => !cls(x).includes('sr-text')).map((x) => x.textContent)).toEqual([])
    r.unmount()
  })

  it('where the first tag fits and the last does not, the last alone moves to the title, the first drawn beside the citation (review 2 of wave 3: the Kakṣyā line at 1280 moved both with 116 px spare, where BAV BPHS fit)', () => {
    const cited = `${RULE.what} · ${RULE.source}`
    // the line as wide as the citation, the first tag, the checks' count and the line's two 6 px gaps, and a pixel
    const first = testTextWidth(RULE.tags[0]!.text, 10, 400) + chipPad
    const count = testTextWidth('3 checks', 10, 400) + 13 + CHECKS_PAD
    lineW = Math.ceil(ruleWidth(cited) + first + count + 2 * 6) + 1
    const r = mount(RULE)
    const line = dom.container.children[0]!
    expect(rungAt(RULE, line)).toEqual({ what: cited, tags: { kept: 1 }, checks: 'count' })
    expect(read(line).tags).toEqual(['BAV bphs'])
    expect(fits(line)).toBe(true)
    // both short do not fit: the rung before it was passed for want of room, not left out
    expect(ruleWidth(cited)).toBeGreaterThan(read(line).room - testTextWidth('digit', 10, 400) - chipPad - 3 - 6)
    expect(setAs(line)).toEqual(fresh(RULE))
    // the last tag in the title and heard after the rule
    expect(line.children[0]!.getAttribute('title')).toBe(`Rule · ${cited}; tags: glyph digit`)
    expect(heardLine(line)).toBe(
      'Rule · Kakṣyā 8 × 3 degrees 45 minutes in the order Sa Ju Ma Su Ve Me Mo As · transits §6.1 · in force: glyph digit ; in force: BAV bphs ; checks: SAV sum 337: holds; 7 BAV totals: holds; 1 × 96 kakṣyā: holds',
    )
    r.unmount()
  })

  it('narrowed from wide to `Rule` alone, the Kakṣyā line takes the ladder’s rungs in its order, each as a fresh mount sets it, the tags drawn again beside the short `what` once the source is in the title (C72)', () => {
    const seen = walk(RULE, 1200, 110, 3)
    const ladder = ruleLadder(RULE)
    inLadderOrder(seen, ladder)
    // every rung up to the source's going to the title is set at some width, the tags moved the last first; past it, a
    // rung no width sets is passed by
    expect(seen.slice(0, 6)).toEqual(ladder.slice(0, 6))
    expect(seen[4]).toEqual({ what: `${RULE.what} · ${RULE.source}`, tags: { kept: 1 }, checks: 'count' })
    expect(seen).toContainEqual({ what: RULE.whatShort, tags: 'full', checks: 'count' })
  })

  it('the seven-kāraka line keeps its citation until the checks are counted and the tags are in the title, the last first, the Unverified Badge drawn beside its scheme tag and moved with it (S11, C72, C144)', () => {
    const seen = walk(KARAKA_SEVEN, 1600, 200, 3)
    inLadderOrder(seen, ruleLadder(KARAKA_SEVEN))
    const cited = `${KARAKA_SEVEN.what} · ${KARAKA_SEVEN.source}`
    expect(seen.slice(0, 5).map((r) => [r.what === cited, r.tags, r.checks])).toEqual([
      [true, 'full', 'all'],
      [true, 'full', 'first'],
      [true, 'full', 'count'],
      [true, { kept: 1 }, 'count'],
      [true, 'none', 'count'],
    ])
    expect(seen.slice(5).every((r) => r.what !== cited && r.checks === 'count')).toBe(true)
  })

  it('a rule-line Badge stands after the citation on every rung that draws the source, and after the drawn statement or the tag before it only on the rungs that move what stood between (SCOPE C102; verify 2 of the close-out wave: the Strands at 1512 read `… · Phaladīpikā 26 (gocara) [Unverified]`)', () => {
    // each Badge's drawn left neighbour (a visually hidden item skipped) and the words it is heard with (its hidden
    // `: <words>` sibling; null for a Badge with none of its own), the no-break spaces read as spaces
    const sp = (s: string): string => s.replace(/\u00A0/g, ' ')
    const badges = (line: FakeElement): { left: string; heard: string | null }[] =>
      line.children.flatMap((c, i) => {
        if (!cls(c).includes('inst-rl-badge')) return []
        const left = line.children
          .slice(0, i)
          .filter((x) => !outOfFlow(x))
          .at(-1)!
        const next = line.children[i + 1]
        return [{ left: sp(drawn(left)), heard: next && outOfFlow(next) && next.textContent.startsWith(': ') ? sp(next.textContent.slice(2)) : null }]
      })
    // the Badges' neighbours as the line narrows from `from` px to 200 px, each change once, in order
    const narrowing = (p: Rule, from: number): { left: string; heard: string | null }[][] => {
      lineW = from
      const r = mount(p)
      const line = dom.container.children[0]!
      const out: { left: string; heard: string | null }[][] = []
      for (let w = from; w >= 200; w -= 3) {
        resize(w)
        const at = badges(line)
        if (JSON.stringify(out.at(-1)) !== JSON.stringify(at)) out.push(at)
      }
      r.unmount()
      return out
    }
    // the Strands' Badge, first among the tags: after the citation on every rung that draws it, then after the long
    // statement, whose last words are not the Badge's, the short one, which are, and `Rule` alone
    const said = 'BAV split at 4'
    const strands = narrowing(STRANDS, 2400)
    expect(strands).toEqual([`Rule · ${STRANDS.what} · ${STRANDS.source}`, `Rule · ${STRANDS.what}`, `Rule · ${said}`, 'Rule'].map((left) => [{ left, heard: said }]))
    expect(strands.map(([b]) => b!.left.endsWith(said))).toEqual([false, false, true, false])
    // the Kāraka scheme's Badge, heard with no words of its own: after the scheme tag it qualifies on the rungs that
    // draw it, and not drawn on the rungs that move that tag to the title (SCOPE C144): never after the `what` box,
    // where it read as the citation unverified (detail-QA round 1, jaimini-66: `… · BPHS 32.3–8 [Unverified]`)
    const scheme = KARAKA_SEVEN.tags![0]!.text
    const karaka = narrowing(KARAKA_SEVEN, 1600)
    const beside = JSON.stringify([{ left: scheme, heard: null }])
    expect(
      karaka.every((at) => at.length === 0 || JSON.stringify(at) === beside),
      JSON.stringify(karaka),
    ).toBe(true)
    expect(JSON.stringify(karaka[0])).toBe(beside)
    expect(karaka.at(-1)).toEqual([])
  })

  it('the Kakṣyā line at 1440: the source in the title, the short `what` and both tags drawn beside the checks’ count, where the tags fit (review 1: at 477 px they went to the title with 225 px empty)', () => {
    // one short form (a string: the width below is that form's, never a list's)
    const short = 'Kakṣyā 8 × 3°45′ · stroke = a point'
    const KAKSHYA: Rule = {
      what: 'Kakṣyā 8 × 3°45′ in the order Sa Ju Ma Su Ve Me Mo As · ring = whose BAV · stroke = a point from the kakṣyā’s lord',
      whatShort: short,
      source: 'Phaladīpikā 23.16–19; Sūrya Siddhānta 12.31',
      tags: [
        { text: 'BAV BPHS', kind: 'variant', title: 'Setting in force. Aṣṭakavarga tables: BPHS.' },
        { text: 'empty = blank', kind: 'variant', title: 'Setting in force. Point mark: rekhā. The field draws a stroke for a point and nothing in an empty slot.' },
      ],
      checks: CHECKS,
    }
    // the shot's case in this file's measure (its text is wider than the app's faces): a line 1 px wider than the short
    // `what`, the two tags (their padding, the 3 px between them) and the checks' count with the line's three 6 px gaps
    const tagsW = testTextWidth('BAV BPHS', 10, 400) + chipPad + testTextWidth('empty = blank', 10, 400) + chipPad + 3
    const count = testTextWidth('3 checks', 10, 400) + 13 + CHECKS_PAD
    lineW = Math.ceil(ruleWidth(short) + tagsW + count + 3 * 6) + 1
    const r = mount(KAKSHYA)
    const line = dom.container.children[0]!
    expect(rungAt(KAKSHYA, line)).toEqual({ what: short, tags: 'full', checks: 'count' })
    expect(read(line).tags).toEqual(['BAV BPHS', 'empty = blank'])
    expect(fits(line)).toBe(true)
    // the long `what` has no room here even with the tags in the title: it outranks them, so they gave way first
    expect(ruleWidth(KAKSHYA.what)).toBeGreaterThan(lineW - count - 6)
    expect(setAs(line)).toEqual(fresh(KAKSHYA))
    // the source is in the title, the tags drawn (none moved), and heard after the rule's source
    expect(line.children[0]!.getAttribute('title')).toBe(`Rule · ${KAKSHYA.what} · ${KAKSHYA.source}`)
    r.unmount()
  })

  it('the `what` box’s title is the whole rule, with the tags the rung moved, wherever the line leaves words out; a screen reader hears the rule, then the moved tags each after its kind, never `tags:`', () => {
    lineW = 2000
    const r = mount(KARAKA_SEVEN)
    const line = dom.container.children[0]!
    const title = (): string | null => line.children[0]!.getAttribute('title')
    const heard = (): string[] => all(line.children[0]!).filter((x) => cls(x).includes('visually-hidden')).map((x) => x.textContent)
    const whole = `Rule · ${KARAKA_SEVEN.what} · ${KARAKA_SEVEN.source}`
    expect(title()).toBeNull()
    expect(heard()).toEqual([whole])
    // the narrowest rung: `Rule` alone, the tags in the title, the Badge with the scheme tag it qualifies (SCOPE C144),
    // its title inside that tag's brackets (SCOPE C154)
    resize(200)
    expect(rungAt(KARAKA_SEVEN, line)).toEqual({ what: null, tags: 'none', checks: 'count' })
    expect(line.children.filter((c) => cls(c).includes('inst-rl-badge'))).toEqual([])
    // the title: the rule, then `; tags: ` (a delimiter no source holds; host steps part the source from the tags at it)
    expect(title()).toBe(`${whole}; tags: ${movedTagsText(KARAKA_SEVEN.tags!, 'none')}`)
    expect(title()).toContain('; tags: 7 kārakas, no PiK (Seven cara kārakas, no Pitṛkāraka; Rāhu not included. Unverified: the seven-kāraka scheme is unverified); kārakāṃśa')
    // heard: the rule alone in the first hidden span (its source last), the moved tags after it with their kinds
    expect(heard()).toEqual([whole, ` · ${movedTagsSaid(KARAKA_SEVEN.tags!, 'none')}`])
    expect(heard().join('')).not.toContain('tags:')
    r.unmount()
  })

  it('a wide line is set whole; one short of room for every check folds them behind the first, its title the rest; narrower, `Rule` alone beside their count', () => {
    lineW = 2000
    const r = mount(RULE)
    let s = read()
    expect(s.what).toBe(`Rule · ${RULE.what} · ${RULE.source}`)
    expect(s.tags).toEqual(['BAV bphs', 'glyph digit'])
    expect(s.checks).toBe('SAV sum 337' + '7 BAV totals' + '1 × 96 kakṣyā')
    // a pixel short of the full line: the checks fold, the rule and its tags whole
    resize(lineW - s.room + ruleWidth(`${RULE.what} · ${RULE.source}`) - 1)
    s = read()
    expect(s.what).toBe(`Rule · ${RULE.what} · ${RULE.source}`)
    expect(s.tags).toEqual(['BAV bphs', 'glyph digit'])
    expect(s.checks).toBe('SAV sum 3372 more')
    // every check still heard, and each with its words in a title
    expect(s.heard).toBe('SAV sum 337: holds; 7 BAV totals: holds; 1 × 96 kakṣyā: holds')
    expect(s.titles).toEqual(['SAV sum 337: holds', '7 BAV totals: holds; 1 × 96 kakṣyā: holds'])
    // narrower: `Rule` alone beside the checks' count, no tag drawn; `Rule` is never cut while a rung remains
    resize(Math.ceil(testTextWidth('3 checks', 10, 400) + 13 + CHECKS_PAD + 6 + ruleWidth(null) + 1))
    s = read()
    expect(s.what).toBe('Rule')
    expect(s.tags).toEqual([])
    expect(s.checks).toBe('3 checks')
    expect(s.titles).toEqual(['SAV sum 337: holds; 7 BAV totals: holds; 1 × 96 kakṣyā: holds'])
    expect(s.room).toBeGreaterThanOrEqual(ruleWidth(null))
    // wide again: the full line (a new width starts from the top of the ladder)
    resize(2000)
    expect(read().what).toBe(`Rule · ${RULE.what} · ${RULE.source}`)
    r.unmount()
  })

  it('a screen reader hears the rule’s and the checks’ angles in words, never °′″ (DESIGN §6), the glyphs drawn as they are', () => {
    const nodes = { ...RULE, checks: [pass('Nodes', 'Ke = Ra + 180°', 'Ketu = Rāhu + 180 degrees'), pass('Lagna', 'Lagna within 0.01°'), CHECKS[0]!] }
    lineW = 2000
    const r = mount(nodes)
    const line = dom.container.children[0]!
    const said = all(line.children[0]!).find((x) => cls(x).includes('visually-hidden'))!.textContent
    expect(said).toBe('Rule · Kakṣyā 8 × 3 degrees 45 minutes in the order Sa Ju Ma Su Ve Me Mo As · transits §6.1')
    let s = read()
    expect(s.checks).toBe('Ke = Ra + 180°' + 'Lagna within 0.01°' + 'SAV sum 337')
    // each check's words, then `: holds`, the checks parted by `;` (review 2 of wave 3: `holders tile the day holds`)
    expect(s.heard).toBe('Ketu = Rāhu + 180 degrees|: holds;|Lagna within 0.01 degrees|: holds;|: holds')
    // the glyphs are hidden from the screen reader where its words differ; a label in words is heard as drawn
    const hidden = all(line).filter((x) => x.localName === 'span' && x.getAttribute('aria-hidden') === 'true' && cls(x.parentNode).includes('inst-rl-chk'))
    expect(hidden.map(drawn)).toEqual(['Ke = Ra + 180°', 'Lagna within 0.01°'])
    // as the count (no rung fits: the last is set): the checks' spoken words, with no °′″
    resize(50)
    s = read()
    expect(s.checks).toBe('3 checks')
    expect(s.heard).toBe('Ketu = Rāhu + 180 degrees: holds; Lagna within 0.01 degrees: holds; SAV sum 337: holds')
    expect(s.heard).not.toMatch(/[°′″]/)
    r.unmount()
  })

  it('short forms as a list, widest first: each takes its rungs in turn before `Rule` alone; one form is the list of one (S14, wave 4)', () => {
    const forms = ['Kakṣyā 8 × 3°45′ by sign', 'Kakṣyā 8 × 3°45′', 'Kakṣyā']
    const rungs = (what: string): RuleRung[] => [
      { what, tags: 'full', checks: 'count' },
      { what, tags: 'short', checks: 'count' },
      { what, tags: { kept: 1 }, checks: 'count' },
      { what, tags: 'none', checks: 'count' },
    ]
    const ladder = ruleLadder({ ...RULE, whatShort: forms })
    expect(ladder.slice(10)).toEqual([...forms.flatMap(rungs), { what: null, tags: 'none', checks: 'count' }])
    expect(ruleLadder({ ...RULE, whatShort: [RULE.whatShort] })).toEqual(ruleLadder(RULE))
    // a form equal to one before it adds no rung; an empty list is no short form
    expect(ruleLadder({ ...RULE, whatShort: [RULE.what, RULE.whatShort, RULE.whatShort] })).toEqual(ruleLadder(RULE))
    expect(ruleLadder({ ...RULE, whatShort: [] })).toEqual(ruleLadder({ ...RULE, whatShort: undefined }))
    // drawn: the line steps through the forms as its room narrows, each the widest that fits beside the count
    lineW = 2000
    const r = mount({ ...RULE, whatShort: forms })
    const count = testTextWidth('3 checks', 10, 400) + 13 + CHECKS_PAD + 6
    for (const form of forms) {
      resize(Math.ceil(count + ruleWidth(form) + 1))
      expect(read().what).toBe(`Rule · ${form}`)
    }
    resize(Math.ceil(count + ruleWidth(forms[2]!) - 1))
    expect(read().what).toBe('Rule')
    r.unmount()
  })

  it('a short rule that fits beside the checks’ count keeps its words, `Rule · <what short>` and `3 checks`, before `Rule` alone (S15)', () => {
    lineW = 2000
    const r = mount(RULE)
    const count = testTextWidth('3 checks', 10, 400) + 13 + CHECKS_PAD + 6
    // room for the short rule beside the count, the tags and the source in the title; not for the long rule
    resize(Math.ceil(count + ruleWidth(RULE.whatShort) + 1))
    expect(count + ruleWidth(RULE.what)).toBeGreaterThan(lineW)
    const s = read()
    expect(s.what).toBe(`Rule · ${RULE.whatShort}`)
    expect(s.tags).toEqual([])
    expect(s.checks).toBe('3 checks')
    expect(s.heard).toBe('SAV sum 337: holds; 7 BAV totals: holds; 1 × 96 kakṣyā: holds')
    expect(setAs(dom.container.children[0]!)).toEqual(fresh(RULE))
    r.unmount()
  })

  it('the tags follow `Rule · <what>` and the checks stand at the line’s end; the free space before them is room the fit reads (S15 item 16)', () => {
    // instruments.css: the what box as wide as its words, the checks' left margin auto (no free space in the what box)
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    const block = (sel: string): string => new RegExp(`\\n${sel.replace(/\./g, '\\.')} \\{([^}]*)\\}`).exec(css)?.[1] ?? ''
    expect(block('.inst-rl-what')).toContain('flex: 0 1 auto;')
    expect(block('.inst-rl-checks')).toContain('margin-left: auto;')
    expect(block('.inst-rl-checks')).toContain(`padding-left: ${CHECKS_PAD}px;`)
    lineW = 2000
    const r = mount(RULE)
    const line = dom.container.children[0]!
    const what = line.children[0]!
    // the full line, with room to spare: the what box is its words, the rest of the room lies before the checks
    expect(read().what).toBe(`Rule · ${RULE.what} · ${RULE.source}`)
    expect(what.getBoundingClientRect().width).toBeLessThan(read().room)
    expect(freeIn(line)).toBeGreaterThan(0)
    // the fit's room is the line's, the free space included, never the what box's width
    expect(roomOf(line)!.room).toBeCloseTo(read().room, 9)
    // narrowed to where the full line just fits: still the full line
    resize(lineW - read().room + ruleWidth(`${RULE.what} · ${RULE.source}`) + 0.5)
    expect(read().what).toBe(`Rule · ${RULE.what} · ${RULE.source}`)
    expect(roomOf(line)!.room).toBeCloseTo(read().room, 9)
    r.unmount()
  })

  it('the e2e reader of the room (test/e2e/lib `ruleRoom`, which host steps read) reads the fit’s room (`roomOf`) on the same line at each width (review 2)', async () => {
    const { ruleRoom } = (await import(/* @vite-ignore */ '../../../e2e/lib/instruments' + '.mjs')) as { ruleRoom: (sel: string) => { w: number; room: number; shown: number; spare: number } | null }
    // the Kāraka Ladder's line: three tags, the Badge among them, each 3 px after the one before, and three checks
    const r = mount(KARAKA_SEVEN)
    const line = dom.container.children[0]!
    // this file's document reads no combinators: the reader's two selectors answered for this line
    const doc = dom.document as unknown as { querySelector: (s: string) => FakeElement | null }
    const own = doc.querySelector.bind(doc)
    doc.querySelector = (s) => (s === '#card .inst-rule' ? line : own(s))
    const what = line.children.find((c) => cls(c).includes('inst-rl-what'))!
    what.querySelector = (s) => (s === ':scope > [aria-hidden="true"]' ? (what.children.find((c) => c.getAttribute('aria-hidden') === 'true') ?? null) : FakeElement.prototype.querySelector.call(what, s))
    const seen = new Set<number>()
    for (const w of [2000, ...WINDOWS.map((x) => x.w), 600, 300]) {
      resize(w)
      const fit = roomOf(line)!
      const e2e = ruleRoom('#card')!
      expect([e2e.w, e2e.room], `at ${w}`).toEqual([fit.w, fit.room])
      // this file's layout gives the what box no less than none: at 300 the other items overfill the line
      expect(Math.max(0, fit.room), `at ${w}`).toBeCloseTo(read().room, 9)
      seen.add(Math.round(fit.room))
    }
    // a line the reader cannot find, as one not rendered, reads null
    doc.querySelector = () => null
    expect(ruleRoom('#card')).toBeNull()
    expect(seen.size).toBe(6)
    r.unmount()
  })

  it('widened from 1280 to 1440 the line steps back up to the rung a fresh mount sets (S16, S17)', () => {
    const r = mount(KARAKA_SEVEN)
    const line = dom.container.children[0]!
    // no width yet (the card laid out before its column): the last rung
    expect(read().what).toBe('Rule')
    for (const { window, w } of [...WINDOWS, ...[...WINDOWS].reverse()]) {
      resize(w)
      expect(setAs(line), `at ${window}`).toEqual(fresh(KARAKA_SEVEN))
      expect(fits(line), `at ${window}`).toBe(true)
    }
    // 1280 then 1440: the wider window sets words at least as wide, never `Rule` alone kept from before
    const shown = (): number => ruleWidth(read().what === 'Rule' ? null : read().what.slice('Rule · '.length))
    resize(WINDOWS[0]!.w)
    const at1280 = shown()
    resize(WINDOWS[2]!.w)
    expect(read().what).not.toBe('Rule')
    expect(shown()).toBeGreaterThanOrEqual(at1280)
    r.unmount()
  })

  it('the fold’s and the count’s figures are the display’s numerals (SCOPE C23); the instrument’s own words are its own', () => {
    numerals = 'devanagari'
    lineW = 2000
    const r = mount(RULE)
    // a pixel short of the full line: the checks fold
    resize(lineW - read().room + ruleWidth(`${RULE.what} · ${RULE.source}`) - 1)
    expect(read().checks).toBe('SAV sum 337' + '२ more')
    resize(Math.ceil(testTextWidth('३ checks', 10, 400) + 13 + CHECKS_PAD + 6 + ruleWidth(null) + 1))
    expect(read().what).toBe('Rule')
    expect(read().checks).toBe('३ checks')
    // a screen reader hears the instrument's words for every check
    expect(read().heard).toBe('SAV sum 337: holds; 7 BAV totals: holds; 1 × 96 kakṣyā: holds')
    r.unmount()
  })

  it('a Devanagari run is tagged `sa-Deva` (base.css: its face at 1.1 em) and measured in its own face; an IAST run `sa-Latn`; Devanagari digits stay plain', () => {
    expect(ruleRuns('राज योग ७ – नीच–भङ्ग')).toEqual([
      { text: 'राज योग', deva: true },
      { text: ' ७ – ', deva: false },
      { text: 'नीच–भङ्ग', deva: true },
    ])
    expect(ruleRuns('Rāja Ma–Ve')).toEqual([{ text: 'Rāja Ma–Ve', deva: false }])
    // `Rule`, a word space, then each run in its face: `· ` and ` · Phaladīpikā 7` in the UI face, the Devanagari run at
    // DEVA_EM × 10 px in the Devanagari face
    const ui = (t: string): number => kitMeasure(t, 10, 400)
    expect(ruleWidth('नीचभङ्ग चन्द्र · Phaladīpikā 7')).toBeCloseTo(
      kitMeasure('Rule', 10, 500) + wordGap(10) + ui('·') + wordGap(10) + kitMeasure('नीचभङ्ग चन्द्र', 10 * DEVA_EM, 400, 'deva') + wordGap(10) + ui('· Phaladīpikā 7'),
      9,
    )
    expect(ruleWidth('नीचभङ्ग चन्द्र')).toBeGreaterThan(kitMeasure('Rule', 10, 500) + wordGap(10) + ui('· नीचभङ्ग चन्द्र'))
    lineW = 2000
    const r = mount({
      what: 'नीचभङ्ग चन्द्र',
      source: 'Phaladīpikā 7',
      tags: [{ text: 'नियम २', kind: 'variant' }],
      checks: [pass('Present', 'योग present'), pass('Cancel', '1 cancellation')],
    })
    const line = dom.container.children[0]!
    const tagged = (e: FakeElement): [string, string][] => all(e).flatMap((x) => (x.getAttribute('lang') ? [[x.getAttribute('lang')!, x.textContent] as [string, string]] : []))
    // the rung drawn, the whole rule heard, the tag, the checks
    expect(tagged(line.children[0]!)).toEqual([
      ['sa-Deva', 'नीचभङ्ग चन्द्र'],
      ['sa-Latn', 'Phaladīpikā'],
      ['sa-Deva', 'नीचभङ्ग चन्द्र'],
      ['sa-Latn', 'Phaladīpikā'],
    ])
    expect(tagged(line.children.find((c) => cls(c).includes('inst-tag'))!)).toEqual([['sa-Deva', 'नियम']])
    expect(tagged(line.children.find((c) => cls(c).includes('inst-rl-checks'))!)).toEqual([['sa-Deva', 'योग']])
    expect(drawn(line.children[0]!)).toBe('Rule · नीचभङ्ग चन्द्र · Phaladīpikā 7')
    r.unmount()
  })

  it('each dot of `Rule · <what> · <source>` is `.inst-rl-dot` (the ink of the dots between the checks), its word spaces kept, so the line reads and measures as its words', () => {
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    const block = (sel: string): string => new RegExp(`\\n${sel.replace(/[.+*?^$()[\]{}|\\]/g, '\\$&')} \\{([^}]*)\\}`).exec(css)?.[1] ?? ''
    expect(block('.inst-rl-dot')).toContain('color: var(--text-4);')
    expect(block('.inst-rl-chk + .inst-rl-chk::before')).toContain('color: var(--text-4);')
    lineW = 2000
    const r = mount(strata('Ṣaḍvarga'))
    const what = dom.container.children[0]!.children[0]!
    const shown = what.children.find((c) => c.getAttribute('aria-hidden') === 'true')!
    // three dots: after `Rule`, inside `what`, before the source; each a span of its own between two word spaces
    const dots = all(shown).filter((x) => cls(x).includes('inst-rl-dot'))
    expect(dots.map((d) => d.textContent)).toEqual(['·', '·', '·'])
    expect(shown.textContent).toBe('Rule · Viṃśopaka = sum of weight × viśva / 20 · area = the day’s lowest points · BPHS 7.17–27')
    // the screen reader's words have no dot spans: the whole rule as text
    const heard = what.children.find((c) => cls(c).includes('visually-hidden'))!
    expect(all(heard).some((x) => cls(x).includes('inst-rl-dot'))).toBe(false)
    r.unmount()
  })

  it('a check’s label, the fold’s and the count’s words are set at 500 (the prototype’s `.rl-chk b`); a tag keeps the prototype’s .01em tracking', () => {
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    const block = (sel: string): string => new RegExp(`\\n${sel.replace(/\./g, '\\.')} \\{([^}]*)\\}`).exec(css)?.[1] ?? ''
    expect(block('.inst-rl-chk > span:first-child')).toContain('font-weight: 500;')
    expect(block('.inst-tag')).toContain('letter-spacing: 0.01em;')
    lineW = 2000
    const r = mount(RULE)
    // the label is each check's first child, the icon after it
    const chks = all(dom.container.children[0]!).filter((x) => cls(x).includes('inst-rl-chk'))
    expect(chks.map((c) => [c.children[0]!.localName, drawn(c.children[0]!)])).toEqual([
      ['span', 'SAV sum 337'],
      ['span', '7 BAV totals'],
      ['span', '1 × 96 kakṣyā'],
    ])
    expect(chks.every((c) => c.children[1]!.localName === 'svg')).toBe(true)
    r.unmount()
  })

  it('two checks of one name (the strata’s two `Unknown time`) fold and unfold with no check left behind', () => {
    const p = strata('Ṣaḍvarga')
    lineW = 2000
    const r = mount(p)
    const line = dom.container.children[0]!
    // wide; folded behind the first; `Rule` alone; the checks as their count; wide again: each time the line holds what
    // a fresh mount sets, its four checks or their fold, and never a check left from the step before
    for (const w of [2000, 900, 600, 400, 2000, 600, 2000]) {
      resize(w)
      expect(setAs(line), `at ${w} px`).toEqual(fresh(p))
      expect(fits(line), `Rule · <what> fits at ${w} px`).toBe(true)
    }
    expect(setAs(line).checks).toBe(4)
    r.unmount()
  })

  it('the unknown-time Ṣaḍ, Sapta and Daśa strata at 1280, 1366 and 1440 × 800 in a tab: each state set as a fresh mount sets it, `Rule` never cut (S9)', () => {
    const r = renderInto(dom)
    // the tab opens at 1440 (its host attached after the line's first layout effect), then the audit's widths in turn
    lineW = WINDOWS[2]!.w
    let line = inTab(r, strata(SETS[0]!), true)
    expect(setAs(line), 'opened at 1440 × 800').toEqual(fresh(strata(SETS[0]!)))
    for (const set of SETS)
      for (const { window, w } of [...WINDOWS].reverse().concat(WINDOWS)) {
        resize(w)
        line = inTab(r, strata(set), true)
        const at = `${set} at ${window} × 800`
        expect(setAs(line), at).toEqual(fresh(strata(set)))
        expect(fits(line), `${at}: Rule · <what> fits its box`).toBe(true)
        expect(read(line).room, `${at}: the what box has room`).toBeGreaterThan(0)
      }
    // switched away and back at 1280 (the tab hidden, its host out of the document, then attached after its content)
    resize(WINDOWS[0]!.w)
    inTab(r, strata(SETS[2]!), false)
    line = inTab(r, strata(SETS[2]!), true)
    expect(setAs(line)).toEqual(fresh(strata(SETS[2]!)))
    expect(fits(line)).toBe(true)
    r.unmount()
  })

  it('shown again (a tab back from Settings), the line is fitted anew in the layout it is shown in, not the one it was hidden from (S11)', () => {
    const r = renderInto(dom)
    lineW = 2000
    let line = inTab(r, KARAKA_SEVEN, true)
    expect(read(line).what).toBe(`Rule · ${KARAKA_SEVEN.what} · ${KARAKA_SEVEN.source}`)
    // away and back at the same width: the host is attached after the line's layout effects, and the observer reports
    // the width it had: still the full rule
    inTab(r, KARAKA_SEVEN, false)
    line = inTab(r, KARAKA_SEVEN, true)
    expect(read(line).what).toBe(`Rule · ${KARAKA_SEVEN.what} · ${KARAKA_SEVEN.source}`)
    expect(setAs(line)).toEqual(fresh(KARAKA_SEVEN))
    // away, the window narrowed while away, and back: the rung for the new width
    inTab(r, KARAKA_SEVEN, false)
    lineW = 700
    line = inTab(r, KARAKA_SEVEN, true)
    expect(setAs(line)).toEqual(fresh(KARAKA_SEVEN))
    expect(fits(line)).toBe(true)
    r.unmount()
  })

  it('the rule, its tags or checks changed while the tab is hidden: shown at the same width, the line starts from the full rule', () => {
    const r = renderInto(dom)
    lineW = 2000
    const failed = { ...RULE, checks: [CHECKS[0]!, fail('BAV', '7 BAV totals', 'Su 47 (expected 48)'), CHECKS[2]!] }
    const more = { ...RULE, tags: [...RULE.tags, { text: 'BAV classic', kind: 'variant' as const }] }
    let line = inTab(r, failed, true)
    expect(read(line).what).toBe(`Rule · ${RULE.what} · ${RULE.source}`)
    // hidden, the check holds again and a tag is added; shown at the width it was hidden at
    inTab(r, failed, false)
    inTab(r, RULE, false)
    inTab(r, more, false)
    line = inTab(r, more, true)
    expect(read(line).what).toBe(`Rule · ${RULE.what} · ${RULE.source}`)
    expect(setAs(line)).toEqual(fresh(more))
    r.unmount()
  })

  it('a neighbour that grows at one line width (a tag’s padding under a new style) has the line fitted again', () => {
    lineW = 2000
    const r = mount(RULE)
    const line = dom.container.children[0]!
    // the width at which the full line just fits
    resize(lineW - read().room + ruleWidth(`${RULE.what} · ${RULE.source}`) + 0.5)
    expect(read().what).toBe(`Rule · ${RULE.what} · ${RULE.source}`)
    const before = setAs(line)
    // the line keeps its width; the tags grow by 12 px each: the full rule no longer fits the room left
    chipPad = 20
    frame()
    expect(fits(line)).toBe(true)
    expect(setAs(line)).not.toEqual(before)
    expect(setAs(line)).toEqual(fresh(RULE))
    r.unmount()
  })

  it('a failed check is never folded away: it stands first, and the fold says the rest hold; counted, the count takes the cross', () => {
    const failed = { ...CHECKS[2]!, ok: false, text: '1 × 96 kakṣyā: fails', withheldText: 'kakṣyā ring Sa has 95 slots' }
    const p = { ...RULE, checks: [CHECKS[0]!, CHECKS[1]!, failed] }
    lineW = 2000
    const r = mount(p)
    const line = dom.container.children[0]!
    const failing = (): boolean[] => all(line).filter((x) => cls(x).includes('inst-rl-chk')).map((c) => cls(c).includes('fail'))
    // a pixel short of the full line: the checks fold behind the failed one
    resize(lineW - read().room + ruleWidth(`${RULE.what} · ${RULE.source}`) - 1)
    let s = read()
    expect(s.checks).toBe('1 × 96 kakṣyā' + '2 more')
    expect(s.titles).toEqual(['kakṣyā ring Sa has 95 slots', 'SAV sum 337: holds; 7 BAV totals: holds'])
    expect(failing()).toEqual([true, false])
    expect(s.heard).toBe('SAV sum 337: holds; 7 BAV totals: holds; 1 × 96 kakṣyā: fails')
    // counted: the count is drawn failed (`--negative`, the cross), the failure in its words
    resize(Math.ceil(testTextWidth('3 checks', 10, 400) + 13 + CHECKS_PAD + 6 + ruleWidth(null) + 1))
    s = read()
    expect(s.checks).toBe('3 checks')
    expect(failing()).toEqual([true])
    expect(s.titles).toEqual(['SAV sum 337: holds; 7 BAV totals: holds; kakṣyā ring Sa has 95 slots'])
    expect(s.heard).toBe('SAV sum 337: holds; 7 BAV totals: holds; 1 × 96 kakṣyā: fails')
    r.unmount()
  })

  it('a variant tag whose words are the line’s source draws `rule in force`, titled with the host’s words, heard as its words alone; on every rung and in the moved tags (SCOPE C89: the citation was drawn twice)', () => {
    const title = 'Rule in force: BPHS 36.3–4. Settings › Yogas and functional natures › Gajakesarī rule.'
    const p: Rule = {
      what: 'Jupiter in a kendra from the Moon',
      source: 'BPHS 36.3–4',
      tags: [
        { text: 'BPHS 36.3–4', short: 'BPHS', kind: 'variant', title },
        // the yoga figure's disputed reading (S13): a kind of its own, never heard `in force`
        { text: 'disputed', kind: 'disputed', title: 'Readings differ' },
        // a convention is never replaced, nor a variant whose words only hold the source
        { text: 'BPHS 36.3–4', kind: 'convention' },
        { text: 'rule BPHS 36.3–4', kind: 'variant' },
      ],
      checks: CHECKS,
    }
    expect(ruleInForce(p.tags!, p.source)).toEqual([{ text: RULE_IN_FORCE, kind: 'variant', title }, ...p.tags!.slice(1)])
    // no title from the host: the source, so the setting is still named in words
    expect(ruleInForce([{ text: 'BPHS 36.3–4', kind: 'variant' }], 'BPHS 36.3–4')).toEqual([{ text: 'rule in force', kind: 'variant', title: 'BPHS 36.3–4' }])
    expect(tagSaid({ text: RULE_IN_FORCE, kind: 'variant' })).toBe('rule in force')
    lineW = 2000
    const r = mount(p)
    const line = dom.container.children[0]!
    expect(read(line).tags).toEqual(['rule in force', 'disputed', 'BPHS 36.3–4', 'rule BPHS 36.3–4'])
    const chip = line.children.find((c) => cls(c).includes('inst-tag'))!
    expect([chip.getAttribute('title'), cls(chip)]).toEqual([title, ['inst-tag', 'inst-tag-variant']])
    // heard as its words alone (they say its kind), the others after their kinds
    expect(heardLine(line)).toContain('; rule in force ; disputed ; convention: BPHS 36.3–4 ; in force: rule BPHS 36.3–4 ; checks:')
    expect(heardLine(line)).not.toContain('in force: disputed')
    // the rung that moves every tag names it in the title by its drawn words and the host's title
    resize(150)
    expect(rungAt({ ...p, tags: ruleInForce(p.tags!, p.source) }, line).tags).toBe('none')
    const whatTitle = line.children[0]!.getAttribute('title') ?? ''
    expect(whatTitle).toContain(`; tags: rule in force (${title}); disputed (Readings differ)`)
    expect(whatTitle).not.toContain('; tags: BPHS 36.3–4 (')
    r.unmount()
  })

  it('a variant tag whose words begin with the line’s source draws `rule in force (<rest>)`, titled with the host’s words, with no short form, heard as drawn (SCOPE C108: S13’s option named the source twice)', () => {
    const title = 'Rule in force: Raman, yoga 1 (from the Moon only). The other value of this setting: BPHS 36.3–4. Settings › Yogas and functional natures › Gajakesarī rule.'
    const source = 'Raman, yoga 1'
    const moon = { text: 'Raman, yoga 1 (from the Moon only)', short: 'Moon only', kind: 'variant', title } as const
    const drawn = 'rule in force (from the Moon only)'
    expect(ruleInForce([moon], source)).toEqual([{ text: drawn, kind: 'variant', title }])
    // no title from the host: the tag's own words, so the option is still named in words
    expect(ruleInForce([{ text: moon.text, kind: 'variant' }], source)).toEqual([{ text: drawn, kind: 'variant', title: moon.text }])
    // the separator after the source dropped, a rest in no brackets put in one pair; a rest of separators alone is the source
    expect(ruleInForce([{ text: 'BPHS 36.3–4, from the Moon', kind: 'variant' }], 'BPHS 36.3–4')[0]!.text).toBe('rule in force (from the Moon)')
    expect(ruleInForce([{ text: 'BPHS 36.3–4 · ', kind: 'variant' }], 'BPHS 36.3–4')[0]!.text).toBe(RULE_IN_FORCE)
    // the source ends where a word ends: `BPHS 36.3–4` does not begin with `BPHS 36.3`
    const other: RuleTag[] = [
      { text: 'BPHS 36.3–4', kind: 'variant' },
      // a convention is never replaced, nor a variant whose words hold the source past their start
      { text: moon.text, kind: 'convention' },
      { text: `rule ${moon.text}`, kind: 'variant' },
    ]
    expect(ruleInForce(other, 'BPHS 36.3')).toEqual(other)
    expect(ruleInForce(other.slice(1), source)).toEqual(other.slice(1))
    // heard as drawn: its words say its kind
    expect(tagKindWords({ text: drawn, kind: 'variant' })).toBeNull()
    expect(tagSaid({ text: drawn, kind: 'variant' })).toBe(drawn)
    lineW = 2000
    const p: Rule = { what: 'Jupiter in a kendra from the Moon', source, tags: [moon, { text: 'disputed', kind: 'disputed', title: 'Readings differ' }], checks: CHECKS }
    const r = mount(p)
    const line = dom.container.children[0]!
    expect(read(line).tags).toEqual([drawn, 'disputed'])
    const chip = line.children.find((c) => cls(c).includes('inst-tag'))!
    expect([chip.getAttribute('title'), cls(chip)]).toEqual([title, ['inst-tag', 'inst-tag-variant']])
    expect(heardLine(line)).toContain(`; ${drawn} ; disputed ; checks:`)
    expect(heardLine(line)).not.toContain('in force: rule in force')
    // no short form: the ladder has no rung of short tags, and the host's `Moon only` is drawn at no width
    expect(ruleLadder({ ...p, tags: ruleInForce(p.tags!, source) }).some((g) => g.tags === 'short')).toBe(false)
    for (let w = 2000; w >= 150; w -= 25) {
      resize(w)
      expect(read(line).tags, `at ${w} px`).not.toContain('Moon only')
    }
    r.unmount()
  })

  it('a line fitted with its checks pending keeps its rung when they land: each its final label with the neutral hourglass, heard `computing` (SCOPE C76; S14, S15: the checks chip went from 141 to 63 px)', () => {
    const pending = CHECKS.map((c) => pendingCheck(c.name, c.label))
    const p = { ...RULE, checks: pending }
    const landed = { ...RULE, checks: CHECKS }
    const icons = (line: FakeElement): string[] =>
      all(line)
        .filter((x) => cls(x).includes('inst-rl-chk'))
        .map((c) => {
          const d = all(c).find((x) => x.localName === 'path')?.getAttribute('d') ?? ''
          return d === ICON_PATH.hourglass ? 'hourglass' : d === ICON_PATH.check ? 'check' : d === ICON_PATH.x ? 'x' : d
        })
    const seen = new Set<string>()
    for (const w of [2000, 760, 520, 330, 150]) {
      lineW = w
      const r = mount(p)
      const line = dom.container.children[0]!
      const before = { rung: rungAt(p, line), set: setAs(line), checksW: itemW(line.children.find((c) => cls(c).includes('inst-rl-checks'))!) }
      seen.add(JSON.stringify(before.rung))
      expect(icons(line).every((i) => i === 'hourglass'), `at ${w} px: ${icons(line).join(' ')}`).toBe(true)
      expect(all(line).filter((x) => cls(x).includes('inst-rl-chk')).every((c) => cls(c).includes('pending'))).toBe(true)
      // heard `computing`: each check of the full line after its words, else all in the fold's or count's one part
      expect(read(line).heard, `at ${w} px`).toBe(before.rung.checks === 'all' ? ': computing;|: computing;|: computing' : 'SAV sum 337: computing; 7 BAV totals: computing; 1 × 96 kakṣyā: computing')
      // the checks land, as holding: the rung, the items and the checks' width stand; the icons become ticks
      r.render(inApp(createElement(RuleLine, landed)))
      frame()
      expect(rungAt(landed, line), `at ${w} px`).toEqual(before.rung)
      expect(setAs(line), `at ${w} px`).toEqual(before.set)
      expect(itemW(line.children.find((c) => cls(c).includes('inst-rl-checks'))!)).toBe(before.checksW)
      expect(icons(line).every((i) => i === 'check'), `at ${w} px: ${icons(line).join(' ')}`).toBe(true)
      // and it is the rung a fresh mount of the landed line sets
      expect(setAs(line)).toEqual(fresh(landed))
      r.unmount()
    }
    // the widths walked set the line at more than one rung (the check is not of one rung only)
    expect(seen.size).toBeGreaterThan(2)
    // folded or counted, a failure takes the cross over the hourglass; else a pending check the hourglass
    lineW = 150
    const mixed = mount({ ...RULE, checks: [CHECKS[0]!, pending[1]!, CHECKS[2]!] })
    expect(read().checks).toBe('3 checks')
    expect(icons(dom.container.children[0]!)).toEqual(['hourglass'])
    expect(read().heard).toBe('SAV sum 337: holds; 7 BAV totals: computing; 1 × 96 kakṣyā: holds')
    const failed = { ...CHECKS[2]!, ok: false, text: '1 × 96 kakṣyā: fails', withheldText: 'kakṣyā ring Sa has 95 slots' }
    mixed.render(inApp(createElement(RuleLine, { ...RULE, checks: [CHECKS[0]!, pending[1]!, failed] })))
    frame()
    expect(icons(dom.container.children[0]!)).toEqual(['x'])
    mixed.unmount()
  })

  it('an unverified tag is the shared Badge, its word `Unverified` on every rung whatever the tag’s words, titled with the tag’s title (else its words), its words heard after it; every tag’s words are one inline element (review 2 of wave 3: `nodes` drawn in a variant’s box, told by its ink alone)', () => {
    lineW = 2000
    const r = mount({ ...RULE, tags: [{ text: '8 kārakas', kind: 'variant' }, { text: 'Unverified', kind: 'unverified', title: 'the eight-kāraka scheme is unverified' }] })
    const line = dom.container.children[0]!
    const badge = line.children.find((c) => cls(c).includes('inst-rl-badge'))!
    expect(badge.getAttribute('title')).toBe('the eight-kāraka scheme is unverified')
    expect(cls(badge.children[0]!)).toEqual(['badge', 'badge-unverified'])
    expect(drawn(badge)).toBe('Unverified')
    const tag = line.children.find((c) => cls(c).includes('inst-tag'))!
    // the chip (a flex box) holds one span, inside which the IAST run and the space before it are inline
    expect(tag.children.map((c) => c.localName)).toEqual(['span'])
    expect(tag.children[0]!.outerHTML).toBe('<span>8 <span lang="sa-Latn">kārakas</span></span>')
    r.unmount()
    // a component's words: the Badge draws `Unverified` in full and on the rung that moves the tags (`short` unused)
    const nodes: Rule = {
      ...RULE,
      tags: [RULE.tags[0]!, { text: 'nodes occupy', short: 'nodes', kind: 'unverified', title: 'The nodes count as occupants (unverified).' }, { text: 'special horā', kind: 'unverified' }],
    }
    const r2 = mount(nodes)
    const line2 = dom.container.children[0]!
    const badges = (): FakeElement[] => line2.children.filter((c) => cls(c).includes('inst-rl-badge'))
    for (const w of [2000, 150]) {
      resize(w)
      expect(rungAt(nodes, line2).tags, `at ${w} px`).toBe(w === 2000 ? 'full' : 'none')
      expect(badges().map(drawn), `at ${w} px`).toEqual(['Unverified', 'Unverified'])
      expect(badges().map((b) => cls(b.children[0]!).join(' '))).toEqual(['badge badge-unverified', 'badge badge-unverified'])
      expect(badges().map((b) => b.getAttribute('title'))).toEqual(['The nodes count as occupants (unverified).', 'special horā'])
      // each Badge's words in a hidden part after it, which the line lays out as no item
      expect(badges().map((b) => line2.children[line2.children.indexOf(b) + 1]!)).toSatisfy((xs: FakeElement[]) => xs.every((x) => outOfFlow(x)))
      expect(badges().map((b) => line2.children[line2.children.indexOf(b) + 1]!.textContent)).toEqual([': nodes occupy', ': special horā'])
    }
    r2.unmount()
  })
})

describe('the card’s title and spoken list', () => {
  const card = (children: El | null): El =>
    createElement(InstrumentCard, {
      id: 'kakshya',
      surface: 'strength',
      title: 'Kakṣyā Field',
      spoken: ['Field: 8 rings of 96 kakṣyā'],
      rule: { what: 'w', source: 's', checks: [] },
      minW: 300,
      children,
    })
  function Detailed(): El {
    return createElement('svg', { 'aria-details': useSpokenListId() })
  }

  it('stands its title and its note on the host cards’ baseline by construction (SCOPE C58): the host’s inset and its title’s strut, the card’s own padding and row kept; the rail keeps its own', () => {
    const css = readFileSync(resolve('src/renderer/src/styles/instruments.css'), 'utf8')
    const block = (text: string, sel: string): string => new RegExp(`\\n${sel.replace(/[.()[\]>:]/g, (c) => `\\${c}`)} \\{([^}]*)\\}`).exec(text)?.[1] ?? ''
    // the card's 12 px top padding and 28 px title row stay (C12); the expanded title's line box starts 10 px in
    expect(block(css, '.inst-card')).toContain('padding: 12px 16px;')
    expect(block(css, '.inst-h')).toContain('height: 28px;')
    const title = block(css, '.inst-card:not(.inst-collapsed) > .inst-h > .inst-t')
    expect(title).toContain('align-self: flex-start;')
    expect(title).toContain('margin-top: calc(var(--inst-title-top, 10px) - 12px);')
    // its strut: an empty inline box in the UI face at 19/24, the title's runs on its baseline
    const strut = block(css, '.inst-card:not(.inst-collapsed) > .inst-h > .inst-t > span:first-child::before')
    for (const d of ["content: '';", 'font-size: var(--inst-title-strut, 19px);', 'line-height: var(--inst-title-line, 24px);', 'font-family: var(--font-ui);']) expect(strut).toContain(d)
    expect(block(css, '.inst-t')).toContain('align-items: baseline;')
    // the note stands on the same baseline: its line box from the same top, with the same strut (S10, S12: centred in
    // the row, its `+1` stood 1 px below the title's baseline at 1280)
    const note = block(css, '.inst-card:not(.inst-collapsed) > .inst-h > .inst-note')
    expect(note).toContain('align-self: flex-start;')
    expect(note).toContain('margin-top: calc(var(--inst-title-top, 10px) - 12px);')
    const noteStrut = block(css, '.inst-card:not(.inst-collapsed) > .inst-h > .inst-note::before')
    for (const d of ["content: '';", 'font-weight: 400;', 'font-size: var(--inst-title-strut, 19px);', 'line-height: var(--inst-title-line, 24px);', 'font-family: var(--font-ui);']) expect(noteStrut).toContain(d)
    // the host's: the Aṣṭakavarga panel's 10 px inset and its lead title at 19/24 in the UI face
    const av = readFileSync(resolve('src/renderer/src/styles/views/ashtakavarga.css'), 'utf8')
    expect(block(av, '.view-ashtakavarga .panel')).toContain('padding: 10px 14px 12px;')
    const lead = block(av, '.view-ashtakavarga .av-head h2.lead')
    for (const d of ['font-size: 19px;', 'line-height: 24px;', 'font-family: var(--font-ui);']) expect(lead).toContain(d)
    // the strut is the card's title's first child's: the title's words in it
    lineW = 400
    const r = renderInto(dom)
    r.render(inApp(card(null)))
    const h = all(dom.container).find((x) => cls(x).includes('inst-t'))!
    expect(h.children[0]!.localName).toBe('span')
    expect(drawn(h.children[0]!)).toBe('Kakṣyā Field')
    r.unmount()
  })

  it('tags a spoken line’s and the withheld sentence’s Devanagari runs `sa-Deva`, as the rule line does (labels=hi: `शनि takes AK`)', () => {
    lineW = 400
    const r = renderInto(dom)
    r.render(inApp(createElement(InstrumentCard, { id: 'karaka', surface: 'jaimini', title: 'Kāraka Ladder', spoken: ['शनि takes AK at 4°12′'], rule: { what: 'w', source: 's', checks: [] }, minW: 300, children: null })))
    const ul = all(dom.container).find((x) => cls(x).includes('inst-spoken'))!
    expect(ul.children[0]!.outerHTML).toBe('<li><span lang="sa-Deva">शनि</span> takes AK at 4°12′</li>')
    r.unmount()
    // the withheld sentence too: its Devanagari run tagged, its IAST word tagged
    const w = renderInto(dom)
    w.render(inApp(createElement(Withheld, { check: fail('Ranks', 'ranks', 'शनि and राहु tie at 4°12′ in the kāraka ranks'), companionWhere: 'below' })))
    const p = all(dom.container).find((x) => x.localName === 'p')!
    const langs = all(p).flatMap((x) => (x.getAttribute('lang') ? [[x.getAttribute('lang'), x.textContent]] : []))
    expect(langs).toEqual([
      ['sa-Deva', 'शनि'],
      ['sa-Deva', 'राहु'],
      ['sa-Latn', 'kāraka'],
    ])
    expect(p.textContent).toBe("Instrument withheld: शनि and राहु tie at 4°12′ in the kāraka ranks. The table below is the engine's output.")
    w.unmount()
  })

  it('sets the title’s runs as one inline element and tags the spoken lines’ IAST words', () => {
    lineW = 400
    const r = renderInto(dom)
    r.render(inApp(card(null)))
    const h2 = all(dom.container).find((x) => x.localName === 'h2')!
    expect(h2.children[0]!.outerHTML).toBe('<span><span lang="sa-Latn">Kakṣyā</span> Field</span>')
    const ul = all(dom.container).find((x) => cls(x).includes('inst-spoken'))!
    expect(ul.children[0]!.outerHTML).toBe('<li>Field: 8 rings of 96 <span lang="sa-Latn">kakṣyā</span></li>')
    // nothing in the card says the list describes it: the list stays in the tree
    expect(ul.getAttribute('aria-hidden')).toBeNull()
    r.unmount()
  })

  it('two cards of one instrument (two chart tabs) show one collapsed state; a press is reported to the host', () => {
    lineW = 400
    const pressed: boolean[] = []
    const two = (): El =>
      createElement(
        'div',
        null,
        createElement(InstrumentCard, { id: 'kakshya', surface: 'strength', title: 'Kakṣyā Field', spoken: ['a'], rule: { what: 'w', source: 's', checks: [] }, minW: 300, onCollapsedChange: (c: boolean) => pressed.push(c), children: null }),
        createElement(InstrumentCard, { id: 'kakshya', surface: 'strength', title: 'Kakṣyā Field', spoken: ['a'], rule: { what: 'w', source: 's', checks: [] }, minW: 300, children: null }),
      )
    const r = renderInto(dom)
    r.render(inApp(two()))
    const cards = (): FakeElement[] => all(dom.container).filter((x) => x.localName === 'section')
    const toggles = (): FakeElement[] => all(dom.container).filter((x) => cls(x).includes('inst-col'))
    expect(cards().map((c) => cls(c).includes('inst-collapsed'))).toEqual([false, false])
    actNow(() => dom.click(toggles()[0]!))
    expect(cards().map((c) => cls(c).includes('inst-collapsed'))).toEqual([true, true])
    expect(toggles().map((t) => t.getAttribute('aria-expanded'))).toEqual(['false', 'false'])
    expect(pressed).toEqual([true])
    // expanded from the other card: both follow, and only the host that asked hears of presses on its own card
    actNow(() => dom.click(toggles()[1]!))
    expect(cards().map((c) => cls(c).includes('inst-collapsed'))).toEqual([false, false])
    expect(pressed).toEqual([true])
    r.unmount()
  })

  it('a host’s own drawing has the list as its details, and the list stays in the tree, reached line by line (review 2: a description is cut)', () => {
    lineW = 400
    const r = renderInto(dom)
    r.render(inApp(card(createElement(Detailed))))
    const ul = all(dom.container).find((x) => cls(x).includes('inst-spoken'))!
    const svg = all(dom.container).find((x) => x.localName === 'svg' && cls(x.parentNode).includes('inst-b'))!
    expect(svg.getAttribute('aria-details')).toBe(ul.getAttribute('id'))
    expect(ul.getAttribute('aria-hidden')).toBeNull()
    r.unmount()
  })
})
