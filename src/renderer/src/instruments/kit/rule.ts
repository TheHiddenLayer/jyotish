/**
 * The rule line's data and its fit ladder (INSTRUMENTS §1.9; SCOPE C72; IK.md §11), with no DOM or JSX, so a model under
 * the node typecheck names its tags (`RuleTag`) and a test reads the ladder; ui/RuleLine draws the line and re-exports
 * these.
 */
import type { CheckResult } from './checks'
import { spokenAngles } from './format'

export interface RuleTag {
  /** The chip's words, with no brackets (the chip is the bracket): `BAV BPHS`, `Cara by lord and occupants`. */
  text: string
  /** A shorter form of `text`, set where the line is short of room (the fit ladder's tags-short rung on); `text` is then its title. */
  short?: string
  /**
   * What the tag says of the rule (INSTRUMENTS §1.9): a variant in force (`BAV BPHS`), a convention of the app or a
   * modern author's rule (`Cara by lord and occupants`, `gocara aspects: K. N. Rao`), a reading the texts dispute,
   * named and not applied (`disputed`: drawn as a variant's chip, so its words say it), or an unverified component (the
   * shared Badge, whose drawn word is always `Unverified`: the tag's `title`, else its words, is the Badge's title, and
   * its words are heard after it; its `short` is not used). The kind is drawn by the chip's style and said in words
   * (`tagKindWords`), or by the Badge's word.
   */
  kind: 'convention' | 'disputed' | 'modern' | 'unverified' | 'variant'
  title?: string
}

/**
 * A tag's kind in words (IK.md §11): a screen reader hears them before the tag's words, so colour is never the only
 * sign; an unverified tag's is the Badge's drawn word (`BADGE_WORD`).
 */
export const TAG_KIND_WORDS: Readonly<Record<Exclude<RuleTag['kind'], 'unverified'>, string>> = { variant: 'in force', convention: 'convention', modern: 'modern', disputed: 'disputed' }

/** The one word an unverified tag's Badge draws, on every rung and whatever the tag's words (SCOPE W6; IK.md §11). */
export const BADGE_WORD = 'Unverified'

/** The words a variant tag draws where its words are the line's source (SCOPE C89): a citation is never drawn twice. */
export const RULE_IN_FORCE = 'rule in force'

/** Whether `s` is one pair of brackets round the rest (`(from the Moon only)`; not `(a) and (b)`). */
function bracketed(s: string): boolean {
  if (!s.startsWith('(') || !s.endsWith(')')) return false
  let depth = 0
  for (let i = 0; i < s.length; i++) {
    depth += s[i] === '(' ? 1 : s[i] === ')' ? -1 : 0
    if (depth === 0 && i < s.length - 1) return false
  }
  return depth === 0
}

/**
 * The words a variant tag draws in place of its own where they begin with the line's source (SCOPE C89, C108), or null
 * where they do not: `rule in force` for words equal to the source, `rule in force (<rest>)` for words that go on
 * (`Raman, yoga 1 (from the Moon only)` beside `· Raman, yoga 1`). The source must end where a word ends (a space or one
 * of `,;:·(` follows it: `BPHS 36.3–4` does not begin with `BPHS 36.3`); the separator after it is dropped, and a rest
 * already in one pair of brackets keeps that pair alone.
 */
function inForceWords(text: string, source: string): string | null {
  const t = text.trim()
  const src = source.trim()
  if (src === '' || !t.startsWith(src)) return null
  const after = t.slice(src.length)
  if (after !== '' && !/^[\s,;:·(]/.test(after)) return null
  const rest = after.replace(/^[\s,;:·]+/, '')
  if (rest === '') return RULE_IN_FORCE
  return `${RULE_IN_FORCE} ${bracketed(rest) ? rest : `(${rest})`}`
}

/** Whether a tag's words are the ones `ruleInForce` draws, which say its kind (`rule in force`, `rule in force (…)`). */
function saysInForce(text: string): boolean {
  return text === RULE_IN_FORCE || text.startsWith(`${RULE_IN_FORCE} (`)
}

/**
 * The tags as the line sets them (SCOPE C89, C108): a variant tag whose words begin with the line's source (a setting's
 * option named by the verse the rule cites, `BPHS 36.3–4` beside `· BPHS 36.3–4`, or by it and more) draws `rule in
 * force`, and the rest in brackets after it where its words go on (`inForceWords`), with no short form; its title is the
 * host's, which names the setting and the other value, else the tag's own words. Every other tag is as given.
 */
export function ruleInForce(tags: readonly RuleTag[], source: string): RuleTag[] {
  return tags.map((t) => {
    const words = t.kind === 'variant' ? inForceWords(t.text, source) : null
    return words === null ? t : { text: words, kind: 'variant', title: t.title ?? t.text }
  })
}

/**
 * The words said before a tag's (`in force:`), or none for an unverified tag, whose Badge's word says its kind, none
 * for `rule in force` (and `rule in force (…)`), whose words say it, and none for a tag whose words are its kind's
 * (`disputed`, heard once).
 */
export function tagKindWords(t: Pick<RuleTag, 'kind' | 'text'>): string | null {
  if (t.kind === 'unverified' || (t.kind === 'variant' && saysInForce(t.text))) return null
  const kind = TAG_KIND_WORDS[t.kind]
  return t.text.trim().toLowerCase() === kind ? null : `${kind}:`
}

/**
 * An unverified tag's words heard after its Badge, and the Badge's title where the tag has none; null where they are
 * the Badge's word itself (the Kāraka scheme's Badge, heard `Unverified` alone).
 */
export function badgeWords(t: Pick<RuleTag, 'text'>): string | null {
  return t.text.trim().toLowerCase() === BADGE_WORD.toLowerCase() ? null : t.text
}

/**
 * A tag as a screen reader and a line of text say it: its kind and its words (`convention: Cara by lord and
 * occupants`; `rule in force` alone, its words saying its kind); an unverified one as its Badge is heard, the word then
 * the tag's words (`Unverified: <its words>`).
 */
export function tagSaid(t: Pick<RuleTag, 'text' | 'kind'>): string {
  if (t.kind !== 'unverified') {
    const kind = tagKindWords(t)
    return kind === null ? t.text : `${kind} ${t.text}`
  }
  const words = badgeWords(t)
  return words === null ? BADGE_WORD : `${BADGE_WORD}: ${words}`
}

export interface RuleLineProps {
  what: string
  /**
   * The short form of `what`, or its short forms in order, widest first, each set in its turn after the source goes to
   * the title (none: the ladder keeps `what`).
   */
  whatShort?: string | readonly string[]
  /**
   * The rule's statement as a screen reader hears it, where `what` is written in a shorthand the card says otherwise
   * (`in the order Saturn, Jupiter, …` for the drawn `Sa Ju …`; `30 degrees less d` for the drawn `30° − d`); its
   * angles are still said in words. None: `what` is heard as drawn. The drawn line and its titles keep `what`.
   */
  whatSaid?: string
  source: string
  tags?: readonly RuleTag[]
  checks: readonly CheckResult[]
}

/** The rule line's text size and weights (instruments.css `.inst-rule`). */
export const RULE_PX = 10

/** How a rung sets the checks: each one, the first and the count of the rest, or their count alone. */
export type ChecksForm = 'all' | 'first' | 'count'

/**
 * How a rung sets the tags: in their words, in their short forms, the first `kept` of the tags that move drawn short
 * and the rest moved to the title, or all of them moved (`none`: none drawn but an `Unverified` Badge that stays,
 * which is no tag that moves of its own; SCOPE W6, W8, C144).
 */
export type TagsForm = 'full' | 'short' | { kept: number } | 'none'

/** One rung of the fit ladder: the words after `Rule · ` (null: `Rule` alone), the tags' form and the checks'. */
export interface RuleRung {
  what: string | null
  tags: TagsForm
  checks: ChecksForm
}

/**
 * The rungs of the ladder in SCOPE C72's give-way order (IK.md §11), the citation outranking the tags and the checks:
 * the full line; the checks folded behind the first, then as their count; the tags in their short forms, then moved
 * to the title one at a time from the last (the first, the variant in force, drawn longest), then all of them; the
 * source to the title (`Rule · <what>`); `what` in its short form, or in each of its short forms in turn, widest
 * first; `Rule` alone, the last resort. Once the source is
 * in the title no rung draws the citation, so the tags take the room it leaves: each `what` rung after it tries the
 * tags in their words, then short, then moves them one at a time and then all (the long `what` still outranks them:
 * its rung without tags comes before any rung of the short `what`). A rung that would set the line as one before it
 * is left out (an instrument with no short tag, no tag or one tag that moves, one check or no short `what` has fewer).
 */
export function ruleLadder(p: Pick<RuleLineProps, 'what' | 'whatShort' | 'source' | 'tags' | 'checks'>): RuleRung[] {
  // an Unverified Badge is no tag that moves of its own (a wordless one goes with the tag before it: `movedAt`), its
  // word never shortened
  const moving = (p.tags ?? []).filter((t) => t.kind !== 'unverified')
  const short: TagsForm = moving.some((t) => t.short !== undefined && t.short !== t.text) ? 'short' : 'full'
  // the tags moved from the last, the first `kept` drawn short; with none that moves, the rung sets the line as before
  const kept: TagsForm[] = Array.from({ length: Math.max(0, moving.length - 1) }, (_, j) => ({ kept: moving.length - 1 - j }))
  const moved: TagsForm[] = [...kept, moving.length > 0 ? 'none' : short]
  const none = moved.at(-1)!
  const fold: ChecksForm = p.checks.length > 1 ? 'first' : 'all'
  const count: ChecksForm = p.checks.length > 1 ? 'count' : 'all'
  const cited = `${p.what} · ${p.source}`
  const all: RuleRung[] = [
    { what: cited, tags: 'full', checks: 'all' },
    { what: cited, tags: 'full', checks: fold },
    { what: cited, tags: 'full', checks: count },
    { what: cited, tags: short, checks: count },
    ...moved.map((tags) => ({ what: cited, tags, checks: count })),
    ...[p.what, ...(typeof p.whatShort === 'string' ? [p.whatShort] : (p.whatShort ?? []))].flatMap((what) => [
      { what, tags: 'full' as const, checks: count },
      { what, tags: short, checks: count },
      ...moved.map((tags) => ({ what, tags, checks: count })),
    ]),
    { what: null, tags: none, checks: count },
  ]
  const seen = new Set<string>()
  return all.filter((r) => {
    const k = JSON.stringify([r.what, r.tags, r.checks])
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** Whether a tag is a wordless `Unverified` Badge (heard `Unverified` alone: `badgeWords` null), which qualifies the tag before it. */
const wordless = (t: RuleTag): boolean => t.kind === 'unverified' && badgeWords(t) === null

/**
 * The places among the rule's tags of those a rung moves to the title: none in their words or short forms; of the tags
 * that move (every tag but an `Unverified` Badge), all of them, or all after the first `kept`; and with each, a wordless
 * Badge directly after it, which goes with the tag it qualifies (SCOPE C144: left drawn, it stood after the `what` box
 * and read as the citation unverified). Any other Badge stays drawn (W6, W8).
 */
function movedAt(tags: readonly RuleTag[], form: TagsForm): Set<number> {
  if (form === 'full' || form === 'short') return new Set()
  const moving = tags.flatMap((t, at) => (t.kind === 'unverified' ? [] : [at]))
  const moved = new Set(moving.slice(form === 'none' ? 0 : form.kept))
  tags.forEach((t, at) => {
    if (at > 0 && wordless(t) && moved.has(at - 1)) moved.add(at)
  })
  return moved
}

/**
 * The tags a rung draws, each with its place among the rule's tags (`at`) and the form it is drawn in (`short` true:
 * its short form, on every rung after the tags' words): every tag the rung does not move to the title, an `Unverified`
 * Badge on every rung but one that goes with the tag it qualifies (SCOPE W6, W8, C144).
 */
export function rungTags(tags: readonly RuleTag[], form: TagsForm): { tag: RuleTag; at: number; short: boolean }[] {
  const moved = movedAt(tags, form)
  return tags.map((tag, at) => ({ tag, at, short: form !== 'full' })).filter(({ at }) => !moved.has(at))
}

/** The tags a rung moves to the title, in their order (`movedAt`). */
function movedTags(tags: readonly RuleTag[], form: TagsForm): RuleTag[] {
  const moved = movedAt(tags, form)
  return tags.filter((_, at) => moved.has(at))
}

/** A tag's own title, where it says more than its words. */
const ownTitle = (t: RuleTag): string | null => (t.title === undefined || t.title === t.text ? null : t.title)

/**
 * A wordless Badge moved with its tag as one sentence (SCOPE C154): its title where that is in the shared grammar and
 * so says it is unverified (`Unverified: BPHS 32.1–2 takes …`), else `Unverified: <its title>`, else `Unverified`.
 */
function badgeSentence(t: RuleTag): string {
  const title = ownTitle(t)
  return title === null ? BADGE_WORD : title.startsWith(`${BADGE_WORD}:`) ? title : `${BADGE_WORD}: ${title}`
}

/**
 * The tags a rung moves to the title, each as `words` gives it with its own title in brackets (`BAV BPHS (Setting in
 * force. …)`), joined by `; `. A wordless Badge moved with the tag it qualifies (SCOPE C144) is a further sentence
 * inside that tag's brackets, after its title (SCOPE C154: `7 kārakas, no PiK (Seven cara kārakas, no Pitṛkāraka; Rāhu
 * not included. Unverified: BPHS 32.1–2 takes …)`), a full stop closing a title that has none, so each moved tag has
 * one bracketed title and no `.;` occurs; empty when it moves none.
 */
function movedWords(tags: readonly RuleTag[], form: TagsForm, words: (t: RuleTag) => string): string {
  const moved: { t: RuleTag; notes: string[] }[] = []
  for (const t of movedTags(tags, form)) {
    const host = moved.at(-1)
    const title = ownTitle(t)
    if (host && wordless(t)) host.notes.push(badgeSentence(t))
    else moved.push({ t, notes: title === null ? [] : [title] })
  }
  const sentences = (notes: readonly string[]): string => notes.reduce((a, n) => `${a}${/[.!?]$/.test(a) ? '' : '.'} ${n}`)
  return moved.map(({ t, notes }) => (notes.length ? `${words(t)} (${sentences(notes)})` : words(t))).join('; ')
}

/**
 * The words of the tags a rung moves to the title (`movedWords`). The `what` box's title is the whole rule, then
 * `; tags: ` and these words (a delimiter no source holds, which host steps read to part the source from the tags).
 */
export function movedTagsText(tags: readonly RuleTag[], form: TagsForm): string {
  return movedWords(tags, form, (t) => t.text)
}

/**
 * The tags a rung moves to the title as a screen reader hears them after the rule (`movedWords`), each with its kind
 * in words (`in force: BAV BPHS (Setting in force. …)`; `in force: 7 kārakas, no PiK (… Rāhu not included. Unverified:
 * <why>)`); empty when it moves none.
 */
export function movedTagsSaid(tags: readonly RuleTag[], form: TagsForm): string {
  return movedWords(tags, form, tagSaid)
}

/**
 * A text of the line in its script's runs, in order (IK.md §11): a Devanagari run (letters, and the spaces and en
 * dashes between them) is `deva`, set under `lang="sa-Deva"`; the rest, Devanagari digits included (they are numbers),
 * is set as `Txt` sets it.
 */
export function ruleRuns(text: string): { text: string; deva: boolean }[] {
  return text
    .split(/([\u0900-\u0965\u0970-\u097F]+(?:[\s–]+[\u0900-\u0965\u0970-\u097F]+)*)/u)
    .map((t, i) => ({ text: t, deva: i % 2 === 1 }))
    .filter((r) => r.text !== '')
}

/** The whole rule in words as drawn (its title). */
export function ruleText(p: Pick<RuleLineProps, 'what' | 'source'>): string {
  return `Rule · ${p.what} · ${p.source}`
}

/** The whole rule as a screen reader hears it: `whatSaid` in place of `what` where given, its angles in words. */
export function ruleSaid(p: Pick<RuleLineProps, 'what' | 'whatSaid' | 'source'>): string {
  return spokenAngles(ruleText({ what: p.whatSaid ?? p.what, source: p.source }))
}
