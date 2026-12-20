/**
 * Palette commands (plan-redesign §3.11, DESIGN §5 Command palette): the command shape, fuzzy subsequence matching
 * with a word-start bonus, and grouping into Views / Charts / Commands. DOM-free (test/ui/shell.test.ts).
 */

export type CommandGroup = 'Views' | 'Charts' | 'Commands'

export const GROUP_ORDER: readonly CommandGroup[] = ['Views', 'Charts', 'Commands']

/** The one placeholder of both search fields: the toolbar's ⌘K field and the palette's input. */
export const SEARCH_PLACEHOLDER = 'Charts, views, commands'

export interface Command {
  id: string
  group: CommandGroup
  title: string
  /** Muted detail after the title (`text-3`). */
  detail?: string
  /** Extra words matched but not shown. */
  keywords?: readonly string[]
  /** Chord from the keymap, shown as key caps on the right. */
  keys?: string
  icon:
    | 'grid'
    | 'layers'
    | 'timeline'
    | 'clock'
    | 'target'
    | 'scale'
    | 'shield'
    | 'cal'
    | 'user'
    | 'plus'
    | 'pencil'
    | 'sliders'
    | 'keyboard'
    | 'info'
    | 'sun'
    | 'moon'
    | 'north'
    | 'south'
    | 'east'
    | 'note'
    | 'x'
    | 'check'
    | 'home'
    | 'lock'
  /** Preview kind for the right pane. */
  preview?: { kind: 'section'; section: string } | { kind: 'tab'; tabId: string } | { kind: 'saved'; savedId: string } | { kind: 'text'; text: string }
  /** `keepOpen`: run from the palette with ⌘↵, which stays open, so the command must leave focus in its field. */
  run: (opts?: { keepOpen: boolean }) => void
}

export interface MatchResult {
  score: number
  /** Indices of matched characters in the title (underlined). */
  hits: number[]
}

const isWordStart = (s: string, i: number): boolean => i === 0 || /[\s\-·:/(,]/.test(s[i - 1] ?? '')

/** Strip diacritics so "dasa" matches "Daśā" and "panchanga" … "Pañcāṅga" by subsequence. */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/**
 * Fuzzy subsequence match: every query character must appear in order. Score: +10 per word-start hit, +5 per hit
 * that continues a run, −1 per skipped character before the first hit; null when it does not match. Diacritics fold.
 */
export function fuzzyMatch(query: string, text: string): MatchResult | null {
  const q = fold(query).replace(/\s+/g, ' ').trim()
  if (!q) return { score: 0, hits: [] }
  const t = fold(text)
  // Map folded positions back to the original string (NFD removal can shorten it).
  const map: number[] = []
  {
    let fi = 0
    for (let i = 0; i < text.length; i++) {
      const f = fold(text[i]!)
      for (let k = 0; k < f.length; k++) map[fi++] = i
    }
  }
  const hits: number[] = []
  let score = 0
  let ti = 0
  let prev = -2
  for (const ch of q) {
    if (ch === ' ') {
      prev = -2
      continue
    }
    let found = -1
    // Prefer a word-start occurrence when one exists ahead.
    for (let j = ti; j < t.length; j++) {
      if (t[j] === ch && isWordStart(t, j) && j !== prev + 1) {
        found = j
        break
      }
      if (t[j] === ch && j === prev + 1) {
        found = j
        break
      }
    }
    if (found < 0) found = t.indexOf(ch, ti)
    if (found < 0) return null
    if (hits.length === 0) score -= found
    score += isWordStart(t, found) ? 10 : found === prev + 1 ? 5 : 1
    hits.push(map[found] ?? found)
    prev = found
    ti = found + 1
  }
  return { score, hits }
}

export interface RankedCommand {
  cmd: Command
  hits: number[]
  score: number
}

/** Rank one command against the query: the title, else a keyword (no underline then). */
export function matchCommand(cmd: Command, query: string): RankedCommand | null {
  const m = fuzzyMatch(query, cmd.title)
  if (m) return { cmd, hits: m.hits, score: m.score }
  for (const k of cmd.keywords ?? []) {
    const km = fuzzyMatch(query, k)
    if (km) return { cmd, hits: [], score: km.score - 5 }
  }
  return null
}

/** Filter, rank within each group (stable for equal scores) and return groups in Views, Charts, Commands order. */
export function rankCommands(cmds: readonly Command[], query: string, perGroup = 8): { group: CommandGroup; items: RankedCommand[] }[] {
  const out: { group: CommandGroup; items: RankedCommand[] }[] = []
  for (const group of GROUP_ORDER) {
    const items = cmds
      .filter((c) => c.group === group)
      .map((c, i) => ({ r: matchCommand(c, query), i }))
      .filter((x): x is { r: RankedCommand; i: number } => x.r !== null)
      .sort((a, b) => (query.trim() ? b.r.score - a.r.score : 0) || a.i - b.i)
      .slice(0, perGroup)
      .map((x) => x.r)
    if (items.length) out.push({ group, items })
  }
  return out
}

/** The palette's query without its `>` (which lists the Commands group alone), and whether it had one. */
export function paletteQuery(text: string): { query: string; commandsOnly: boolean } {
  const commandsOnly = text.trimStart().startsWith('>')
  return { query: commandsOnly ? text.trimStart().slice(1) : text, commandsOnly }
}

/** The palette's rows for the field's `text` (`rankCommands`, the Commands group alone after a `>`). */
export function paletteRows(cmds: readonly Command[], text: string): { group: CommandGroup; items: RankedCommand[] }[] {
  const { query, commandsOnly } = paletteQuery(text)
  return rankCommands(commandsOnly ? cmds.filter((c) => c.group === 'Commands') : cmds, query)
}

/**
 * The command Enter runs: the row selected (`sel`) in the list drawn for `shown`, the deferred query the list was
 * rendered for, or, where the field already holds a newer query (`typed`), the first row of that query, as a new query
 * selects its first row. Enter never runs a row of a query the field no longer holds (S17: typed, then Enter at once,
 * ran the row selected for the query before).
 */
export function enterCommand(cmds: readonly Command[], typed: string, shown: string, sel: number): Command | undefined {
  const rows = paletteRows(cmds, typed).flatMap((g) => g.items)
  return rows[typed === shown ? Math.min(sel, rows.length - 1) : 0]?.cmd
}

/** Split a title into plain and matched runs for rendering (`<u>` around matched characters). */
export function highlightRuns(text: string, hits: readonly number[]): { text: string; hit: boolean }[] {
  const set = new Set(hits)
  const runs: { text: string; hit: boolean }[] = []
  for (let i = 0; i < text.length; i++) {
    const hit = set.has(i)
    const last = runs[runs.length - 1]
    if (last && last.hit === hit) last.text += text[i]
    else runs.push({ text: text[i]!, hit })
  }
  return runs
}
