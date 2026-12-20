/**
 * The rule line (INSTRUMENTS §1.3, §1.9; docs/spec/redesign/IK.md §11): `Rule · <what> · <source>` and the variant
 * tags on the left, the checks on the right (each its label and a check or cross icon, the failed ones in
 * `--negative`; a check still computing, SCOPE C76, its final label with the neutral hourglass, heard `computing`, so
 * the rung fitted with it is kept when it lands: the fit's inputs are each check's label and `ok`), 400 10 px
 * `--text-3` on an 18 px line. An unverified tag is the shared Badge, its word `Unverified`
 * on every rung, the tag's words in its title and heard after it (W6). A variant tag whose words are the line's source
 * draws `rule in force` (SCOPE C89: a citation is never drawn twice), its title the host's.
 *
 * Fit ladder, never an ellipsis (SCOPE C72's give-way order, the citation outranking the tags and the checks): the
 * full line; the checks folded behind the first (`SAV sum 337 ✓ · 2 more ✓`, the rest in the fold's title), then as
 * their count (`3 checks ✓`); the tags in their short forms, then moved to the title one at a time from the last,
 * then all (an `Unverified` Badge stays drawn, SCOPE W6, W8, but a wordless one goes with the tag before it, C144);
 * the source to the title; `what` short; `Rule` alone, its title the whole rule. The `what` box's title is the whole
 * rule, with the tags it moved (`; tags: <words>`), wherever
 * the line leaves out its words; a screen reader hears the rule, then the tags it moved, each with its kind in words
 * (`in force: BAV BPHS`). A drawn tag is heard after its kind in words too (a visually hidden sibling before the chip:
 * the chip's text stays its words), and the checks after `checks:`, each part after a hidden `; ` and each check of the
 * full line after its words as `: holds` or `: fails`, so the citation, a tag and a check are heard apart, and a
 * convention is never told from a variant by its colour alone. Every word the line holds for a screen reader alone is
 * `sr-text` (base.css), out of a mouse selection, so a copy holds what is drawn. The fit sets the first rung whose
 * `Rule · <what>` (fractional px, kit/measure, `Rule` at 500 and the rest at 400, a Devanagari run in its own face)
 * fits the room the line gives it as laid out with that rung's tags and checks: the line's width less its items and
 * the gaps between them (`roomOf`; the free space before the checks is room). It starts from the full line again
 * when the rule, its tags or checks, the numerals or the fonts change, when the line is shown or attached again, and
 * when the observer reports a line width or a room other than the ones the kept rung was picked at; nothing is
 * measured while the line is not rendered. A screen reader always hears the whole rule and every check, their angles
 * in words (`spokenAngles`, DESIGN §6: a check's `Lagna within 0.01°` is heard `Lagna within 0.01 degrees`), the rule
 * in the host's heard words where it gives them (`whatSaid`, `ruleSaid`). A disputed tag is drawn as a variant's chip
 * and heard `disputed`, never `in force`.
 *
 * The fold's `N more` and the count's `N checks` are written in the display's numerals (SCOPE C23). Each run of the
 * line's words is tagged for its script (`ScriptTxt`): a Devanagari run `lang="sa-Deva"`, an IAST run `sa-Latn`. The
 * dots of `Rule · <what> · <source>` are `--text-4`, as the dots between the checks are (`.inst-rl-dot`), their word
 * spaces kept. Each tag's and check's words are one inline element inside its chip (a flex box), so the space at the
 * edge of a run is kept; a check's label (and the fold's and count's words) is set at 500, its icon at 400.
 * Tags and checks are keyed by their place: two checks of one name must not leave React a duplicate key (a stale check
 * kept in the line at each step to the fold).
 */
import { Fragment, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { citedNumerals, type Numerals } from '@shared/format'
import { Icon } from '../../components/Icon'
import { Badge } from '../../components/ui'
import { useApp } from '../../state'
import { checkSaid, checkState, type CheckResult } from '../kit/checks'
import { spokenAngles } from '../kit/format'
import { BADGE_WORD, badgeWords, movedTagsSaid, movedTagsText, RULE_PX, ruleInForce, ruleLadder, ruleRuns, ruleSaid, ruleText, rungTags, tagKindWords, type ChecksForm, type RuleLineProps, type RuleTag } from '../kit/rule'
import { DEVA_EM, kitMeasure, useKitFonts, wordGap } from '../kit/measure'
import { ScriptTxt } from './ScriptTxt'

export { RULE_PX, ruleLadder, ruleRuns, ruleText, tagSaid, type ChecksForm, type RuleLineProps, type RuleRung, type RuleTag, type TagsForm } from '../kit/rule'

/** The advance of one run of the line's words as it is set; a word space at either end (which the probe drops) added as `wordGap`. */
function runWidth(text: string, deva: boolean): number {
  const size = deva ? RULE_PX * DEVA_EM : RULE_PX
  const family = deva ? 'deva' : 'ui'
  const core = text.trim()
  // a run of spaces alone is one word space
  const edges = (/^\s/.test(text) ? 1 : 0) + (core !== '' && /\s$/.test(text) ? 1 : 0)
  return kitMeasure(core, size, 400, family) + edges * wordGap(size, 400, family)
}

/**
 * The width of `Rule · <rung>` as it is set: `Rule` at 500, the rest at 400 with the word space that starts it (the
 * probe drops a space at a text's end, so it is added as `wordGap`), each run in its own face (a Devanagari run in the
 * Devanagari family at `DEVA_EM` × 10 px), in fractional px; `Rule` alone for null.
 */
export function ruleWidth(rung: string | null): number {
  if (rung === null) return kitMeasure('Rule', RULE_PX, 500)
  return kitMeasure('Rule', RULE_PX, 500) + wordGap(RULE_PX, 400) + ruleRuns(`· ${rung}`).reduce((w, r) => w + runWidth(r.text, r.deva), 0)
}

/**
 * The drawn `· <what>` after `Rule`: each ` · ` separator's dot in `--text-4` (`.inst-rl-dot`, as the prototype's
 * `.rl-dot`), its word spaces kept, so the line reads and measures as its words (`ruleWidth`); each part between them
 * tagged for its script.
 */
function RuleWhat({ children }: { children: string }): React.JSX.Element {
  return (
    <>
      {children.split(' · ').map((part, k) => (
        <Fragment key={k}>
          {k > 0 && (
            <>
              {' '}
              <span className="inst-rl-dot">·</span>{' '}
            </>
          )}
          <ScriptTxt>{part}</ScriptTxt>
        </Fragment>
      ))}
    </>
  )
}

/** A check's title: its words when it holds, its failure with the numbers when it fails. */
function checkTitle(c: CheckResult): string {
  return c.ok ? c.text : c.withheldText
}

/**
 * Words a screen reader hears and the line does not draw: `.visually-hidden` is out of the flow (no item of the line's
 * layout), `.sr-text` out of a mouse selection (base.css), each run tagged for its script.
 */
function Said({ children }: { children: string }): React.JSX.Element {
  return (
    <span className="visually-hidden sr-text">
      <ScriptTxt>{children}</ScriptTxt>
    </span>
  )
}

/**
 * A tag: a hidden `; ` and its kind in words for a screen reader (`; in force:`, `; convention:`), a visually hidden
 * sibling before the chip, so the chip's own text stays its words; then the chip. An unverified tag is the shared
 * Badge, its word `Unverified` whatever the tag's words (`; ` alone before it: the word says the kind), titled with the
 * tag's title, else its words, which are heard after it (`: <its words>`).
 */
function Tag({ t, short }: { t: RuleTag; short: boolean }): React.JSX.Element {
  const kind = tagKindWords(t)
  const words = badgeWords(t)
  const text = short && t.short !== undefined ? t.short : t.text
  return (
    <>
      <Said>{kind === null ? ';' : `; ${kind}`}</Said>
      {t.kind === 'unverified' ? (
        <>
          <span className="inst-rl-badge" title={t.title ?? words ?? undefined}>
            <Badge kind="unverified">
              <span>{BADGE_WORD}</span>
            </Badge>
          </span>
          {words !== null && <Said>{`: ${words}`}</Said>}
        </>
      ) : (
        <span className={`inst-tag inst-tag-${t.kind}`} title={t.title ?? (text === t.text ? undefined : t.text)}>
          <span>
            <ScriptTxt>{text}</ScriptTxt>
          </span>
        </span>
      )}
    </>
  )
}

/**
 * A check's label as drawn; where a screen reader hears other words (an angle in words, `Lagna within 0.01 degrees`;
 * the grahas named, `Ketu = Rāhu + 180 degrees`), the glyphs hidden from it and its words (`checkSaid`) beside them.
 */
function CheckLabel({ c }: { c: CheckResult }): React.JSX.Element {
  const said = checkSaid(c)
  if (said === c.label)
    return (
      <span>
        <ScriptTxt>{c.label}</ScriptTxt>
      </span>
    )
  return (
    <>
      <span aria-hidden="true">
        <ScriptTxt>{c.label}</ScriptTxt>
      </span>
      <Said>{said}</Said>
    </>
  )
}

/**
 * The icon and class of a check, or of a group's fold or count (SCOPE C76): the cross where any fails; else the neutral
 * hourglass where any is still computing; else the tick. Each icon is 10 px, so a check that lands moves nothing.
 */
function stateOf(checks: readonly CheckResult[]): { icon: 'check' | 'x' | 'hourglass'; cls: string } {
  if (checks.some((c) => !c.ok)) return { icon: 'x', cls: ' fail' }
  if (checks.some((c) => c.pending === true)) return { icon: 'hourglass', cls: ' pending' }
  return { icon: 'check', cls: '' }
}

/**
 * The checks in a rung's form. Each check of the full line is heard as its words then `: holds`, `: fails` or
 * `: computing`, a `;` after each but the last, as the folded and counted forms say them all in one hidden part
 * (`checkSaid`, `text`).
 */
function Checks({ checks, form, numerals }: { checks: readonly CheckResult[]; form: ChecksForm; numerals: Numerals }): React.JSX.Element {
  if (form === 'all')
    return (
      <span className="inst-rl-checks">
        {checks.map((c, k) => {
          const st = stateOf([c])
          return (
            <span key={k} className={`inst-rl-chk${st.cls}`} title={checkTitle(c)}>
              <CheckLabel c={c} />
              <Icon name={st.icon} size={10} />
              <Said>{`: ${checkState(c)}${k < checks.length - 1 ? ';' : ''}`}</Said>
            </span>
          )
        })}
      </span>
    )
  // the first failed check stands in front (a failure is never folded away), else the first
  const lead = checks.find((c) => !c.ok) ?? checks[0]!
  const rest = form === 'first' ? checks.filter((c) => c !== lead) : checks
  const leadSt = stateOf([lead])
  const restSt = stateOf(rest)
  return (
    <span className="inst-rl-checks">
      {form === 'first' && (
        <span className={`inst-rl-chk${leadSt.cls}`} title={checkTitle(lead)} aria-hidden="true">
          <span>
            <ScriptTxt>{lead.label}</ScriptTxt>
          </span>
          <Icon name={leadSt.icon} size={10} />
        </span>
      )}
      <span className={`inst-rl-chk inst-rl-more${restSt.cls}`} title={rest.map(checkTitle).join('; ')} aria-hidden="true">
        <span>{citedNumerals(form === 'first' ? `${rest.length} more` : `${rest.length} checks`, numerals)}</span>
        <Icon name={restSt.icon} size={10} />
      </span>
      <Said>{spokenAngles(checks.map((c) => c.text).join('; '))}</Said>
    </span>
  )
}

/** Where a rung was picked: the line's content width and the room it gave `Rule · <what>`, fractional px. */
interface Picked {
  w: number
  room: number
}

const px = (v: string): number => parseFloat(v) || 0

/**
 * The line's content width and the room it gives `Rule · <what>` as laid out now: that width less each item's width
 * with its margins (the tags, the Badge, the checks), the gaps between the line's items, and the `what` box's own
 * margins, padding and border. The checks' left margin is `auto`, the line's free space, which is room: it is not
 * taken. A visually hidden child (a tag's kind in words) is out of the flow: no item, no gap. Null when the line is not
 * rendered (disconnected, or no box), where nothing is measured.
 */
export function roomOf(line: HTMLElement): Picked | null {
  if (!line.isConnected || line.getClientRects().length === 0) return null
  const cs = getComputedStyle(line)
  const w = line.getBoundingClientRect().width - px(cs.paddingLeft) - px(cs.paddingRight) - px(cs.borderLeftWidth) - px(cs.borderRightWidth)
  const items = [...line.children].filter((el) => !el.classList.contains('visually-hidden'))
  let room = w - px(cs.columnGap) * Math.max(0, items.length - 1)
  for (const el of items) {
    const s = getComputedStyle(el)
    room -= (el.classList.contains('inst-rl-checks') ? 0 : px(s.marginLeft)) + px(s.marginRight)
    if (el.classList.contains('inst-rl-what')) room -= px(s.paddingLeft) + px(s.paddingRight) + px(s.borderLeftWidth) + px(s.borderRightWidth)
    else room -= el.getBoundingClientRect().width
  }
  return { w, room }
}

/** The fit's state: the inputs it was set for, the run (each start from the full line is a new run) and the rung. */
interface Fit {
  key: string
  run: number
  i: number
}

export function RuleLine(props: RuleLineProps): React.JSX.Element {
  // A variant tag whose words are the source draws `rule in force` (SCOPE C89): the line sets these tags throughout.
  const p = { ...props, tags: ruleInForce(props.tags ?? [], props.source) }
  // A face that arrives re-renders the line, and the fit below measures again in the new generation.
  const fonts = useKitFonts()
  const { numerals } = useApp().display.format
  const line = useRef<HTMLDivElement>(null)
  const rungs = ruleLadder(p)
  // The inputs a rung is kept for; anything else starts again from the full line.
  const key = JSON.stringify([fonts, numerals, rungs, p.tags.map((t) => [t.text, t.short ?? null, t.kind]), p.checks.map((c) => [c.label, c.ok])])
  const [fit, setFit] = useState<Fit>({ key: '', run: 0, i: 0 })
  const i = fit.key === key ? fit.i : 0
  const r = rungs[i]!
  // The layout the rung on screen was picked in (null: none yet, or measured in none since it was shown or hidden).
  const picked = useRef<Picked | null>(null)
  const observer = useRef<ResizeObserver | null>(null)
  const watched = useRef(new Set<Element>())
  // The observer watches the line and each of its items (a neighbour's width changes the room).
  const watchItems = useEffectEvent((): void => {
    const ro = observer.current
    const el = line.current
    if (!ro || !el) return
    const now = new Set<Element>([el, ...el.children])
    for (const x of watched.current) if (!now.has(x)) ro.unobserve(x)
    for (const x of now) if (!watched.current.has(x)) ro.observe(x)
    watched.current = now
  })
  // The steps, before the paint: the rung is kept only if `Rule · <what>` fits the room the line gives it.
  useLayoutEffect(() => {
    const el = line.current
    if (!el) return
    watchItems()
    const at = roomOf(el)
    if (at === null) {
      picked.current = null
      return
    }
    if (ruleWidth(r.what) > at.room + 1e-9 && i < rungs.length - 1) {
      picked.current = null
      setFit({ key, run: fit.run, i: i + 1 })
      return
    }
    picked.current = at
  }, [key, i, fit.run, r.what, rungs.length])
  // From the full line again, unless the line is not rendered or (`force` false) it lies as the kept rung was picked.
  const repick = useEffectEvent((force: boolean): void => {
    const el = line.current
    const at = el ? roomOf(el) : null
    if (at === null) {
      picked.current = null
      return
    }
    const was = picked.current
    if (!force && was !== null && Math.abs(was.w - at.w) <= 1e-6 && Math.abs(was.room - at.room) <= 1e-6) return
    picked.current = null
    setFit((f) => ({ key, run: f.run + 1, i: 0 }))
  })
  // Mounted, and shown again (an <Activity> runs its layout effects again; a chart tab's host is in the document by
  // then, U1, SCOPE C147): a rung kept from before is picked again from the full line, now if the line is rendered,
  // else on the observer's first report of it. Declared after the steps, so this restart lands after any step of the
  // same commit.
  const shown = useRef(false)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(() => repick(false))
    observer.current = ro
    watched.current = new Set()
    watchItems()
    if (shown.current) repick(true)
    shown.current = true
    return () => {
      ro.disconnect()
      observer.current = null
      picked.current = null
    }
  }, [])
  // the whole rule, and the tags' words where the rung moves them here; the title wherever the line leaves words out
  const moved = movedTagsText(p.tags, r.tags)
  const full = moved === '' ? ruleText(p) : `${ruleText(p)}; tags: ${moved}`
  const whole = r.what === `${p.what} · ${p.source}` && moved === ''
  // heard after the rule, each with its kind in words, never as `tags:`
  const movedSaid = movedTagsSaid(p.tags, r.tags)
  return (
    <div ref={line} className="inst-rule">
      <span className="inst-rl-what" title={whole ? undefined : full}>
        <span aria-hidden="true">
          <b className="inst-rl-k">Rule</b>
          {r.what !== null && <RuleWhat>{` · ${r.what}`}</RuleWhat>}
        </span>
        <Said>{ruleSaid(p)}</Said>
        {movedSaid !== '' && <Said>{spokenAngles(` · ${movedSaid}`)}</Said>}
      </span>
      {/* keyed by the tag's place in the rule, so the Badge kept on the rung that moves the rest is the same node */}
      {rungTags(p.tags, r.tags).map(({ tag, at, short }) => (
        <Tag key={at} t={tag} short={short} />
      ))}
      {p.checks.length > 0 && (
        <>
          <Said>; checks:</Said>
          <Checks checks={p.checks} form={r.checks} numerals={numerals} />
        </>
      )}
    </div>
  )
}
