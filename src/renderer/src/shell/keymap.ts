/**
 * The single keyboard table (plan-redesign §5, DESIGN §6). DOM-free: the shell's dispatcher (AppShell) turns a
 * KeyboardEvent into a chord with `chordOf` and asks `resolveKey` what to do; test/ui/keymap.test.ts checks the table
 * (no duplicate chord within a scope) and the D29 rule (`display.ui.singleKeyShortcuts = false` makes every
 * plain-letter and digit shortcut inert; while a `v`+digits sequence is pending, digit view switching is suspended).
 *
 * Only bindings that work are listed (an omitted feature has no key). Element-level keys handled by the focused
 * widget itself (chart roving, tree grid, timeline) are listed with `handler: 'element'` for the shortcuts sheet, and
 * so is every key a view handles and advertises with a keycap (Daśā ← → ↑ ↓ N, Vargas G M [ ], Pañcāṅga and Transit
 * , . G N): the sheet lists every key the screens show a cap for. A view's plain keys obey D29 like the shell's
 * (`gated`).
 */
import { SECTION_DEFS } from './viewRegistry'

/** Scopes, most specific first when resolving. `chart` = a chart tab is showing and no text field has focus. */
export type KeyScope = 'global' | 'chart' | 'chart-focus' | 'dashas' | 'vargas' | 'yogas' | 'day' | 'palette'

export type KeyGroup = 'General' | 'Charts and tabs' | 'Views' | 'Inside a chart' | 'Daśā' | 'Vargas' | 'Yogas' | 'Pañcāṅga and Transit' | 'Command palette'

export interface KeyBinding {
  /** Command id run by the shell (`handler: 'shell'`), or a descriptive id for element keys. */
  id: string
  /** Chord(s): modifiers in the order ctrl+alt+shift+mod, then the key; `mod` is ⌘ on macOS, Ctrl elsewhere. */
  keys: string
  scope: KeyScope
  group: KeyGroup
  /** What it does (the shortcuts sheet's text). */
  label: string
  handler: 'shell' | 'element'
  /** The digit or letter argument for families such as `view.N` / `tab.N`. */
  arg?: number
  /**
   * An element key that is a plain key a view handles itself (`n`, `g`, `,`): inert, like the shell's plain keys, while
   * `display.ui.singleKeyShortcuts` is off (D29), so the sheet dims it then.
   */
  gated?: boolean
}

const TAB_DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const

export const KEYMAP: readonly KeyBinding[] = [
  { id: 'palette.open', keys: 'mod+k', scope: 'global', group: 'General', label: 'Command palette', handler: 'shell' },
  { id: 'chart.new', keys: 'mod+n', scope: 'global', group: 'Charts and tabs', label: 'New chart', handler: 'shell' },
  { id: 'chart.edit', keys: 'mod+e', scope: 'global', group: 'Charts and tabs', label: 'Edit birth data', handler: 'shell' },
  { id: 'chart.save', keys: 'mod+s', scope: 'global', group: 'Charts and tabs', label: 'Save chart to the library', handler: 'shell' },
  { id: 'settings.open', keys: 'mod+,', scope: 'global', group: 'General', label: 'Settings', handler: 'shell' },
  { id: 'inspector.toggle', keys: 'alt+mod+i', scope: 'global', group: 'General', label: 'Show or hide the inspector', handler: 'shell' },
  { id: 'shortcuts.open', keys: '?', scope: 'global', group: 'General', label: 'Keyboard shortcuts', handler: 'shell' },
  { id: 'layer.close', keys: 'escape', scope: 'global', group: 'General', label: 'Close the topmost layer, else clear the focus', handler: 'shell' },
  ...TAB_DIGITS.map((n): KeyBinding => ({
    id: 'tab.select',
    keys: `mod+${n}`,
    scope: 'global',
    group: 'Charts and tabs',
    label: n === 1 ? 'Chart tab by position' : `Chart tab ${n}`,
    handler: 'shell',
    arg: n,
  })),
  // One binding per registry section, its fixed digit (viewRegistry); the shell runs it only while that section is
  // present (`sectionByDigit`), and the shortcuts sheet lists only those digits (`digitKeys`).
  ...SECTION_DEFS.map(({ digit: n }): KeyBinding => ({
    id: 'view.select',
    keys: String(n),
    scope: 'chart',
    group: 'Views',
    label: n === 1 ? 'View by number' : `View ${n}`,
    handler: 'shell',
    arg: n,
  })),
  { id: 'style.cycle', keys: 's', scope: 'chart', group: 'Views', label: 'Cycle chart style North, South, East', handler: 'shell' },
  { id: 'degrees.toggle', keys: 'd', scope: 'chart', group: 'Views', label: 'Degrees on charts on or off', handler: 'shell' },
  { id: 'varga.sequence', keys: 'v', scope: 'chart', group: 'Views', label: 'Varga by number: v, then its number (Return or a pause ends it)', handler: 'shell' },
  { id: 'chart.cells', keys: 'arrowleft arrowright arrowup arrowdown', scope: 'chart-focus', group: 'Inside a chart', label: 'Move between chart cells', handler: 'element' },
  { id: 'chart.jump', keys: '1 … 9, 0, -, =', scope: 'chart-focus', group: 'Inside a chart', label: 'Jump to sign or house 1 … 12', handler: 'element' },
  { id: 'chart.homeEnd', keys: 'home end', scope: 'chart-focus', group: 'Inside a chart', label: 'Lagna cell, 7th house', handler: 'element' },
  { id: 'chart.select', keys: 'enter space', scope: 'chart-focus', group: 'Inside a chart', label: 'Select the focused cell or graha', handler: 'element' },
  { id: 'dasha.sibling', keys: 'arrowleft arrowright', scope: 'dashas', group: 'Daśā', label: 'Previous or next period at the same level (Sibling)', handler: 'element', gated: true },
  { id: 'dasha.level', keys: 'arrowup arrowdown', scope: 'dashas', group: 'Daśā', label: 'Up to the parent period, down to the running or first sub-period (Level)', handler: 'element', gated: true },
  { id: 'dasha.now', keys: 'n', scope: 'dashas', group: 'Daśā', label: 'Focus the running period (Now)', handler: 'element', gated: true },
  { id: 'timeline.zoom', keys: '+ -', scope: 'dashas', group: 'Daśā', label: 'Zoom the daśā timeline (arrows pan, Home centres on now)', handler: 'element' },
  { id: 'vargas.grid', keys: 'g', scope: 'vargas', group: 'Vargas', label: 'Grid: every varga as a chart', handler: 'element', gated: true },
  { id: 'vargas.matrix', keys: 'm', scope: 'vargas', group: 'Vargas', label: 'Matrix: every varga sign', handler: 'element', gated: true },
  { id: 'vargas.step', keys: 'bracketleft bracketright', scope: 'vargas', group: 'Vargas', label: 'Previous or next varga in an enlarged chart', handler: 'element', gated: true },
  // The Yogas list's own keys (S2 §8): widget keys of a focused listbox, as `chart.cells`, so not gated (D29 gates plain
  // letters and digits only); the list never takes ←, →, letters or digits, which stay the shell's.
  { id: 'yogas.move', keys: 'arrowup arrowdown', scope: 'yogas', group: 'Yogas', label: 'Previous or next yoga in the list', handler: 'element' },
  { id: 'yogas.ends', keys: 'home end', scope: 'yogas', group: 'Yogas', label: 'First or last yoga in the list', handler: 'element' },
  { id: 'day.step', keys: 'comma period', scope: 'day', group: 'Pañcāṅga and Transit', label: 'A day earlier or later', handler: 'element', gated: true },
  { id: 'day.week', keys: 'shift+comma shift+period', scope: 'day', group: 'Pañcāṅga and Transit', label: 'A week earlier or later', handler: 'element', gated: true },
  { id: 'day.date', keys: 'g', scope: 'day', group: 'Pañcāṅga and Transit', label: 'Go to a date: the date field', handler: 'element', gated: true },
  { id: 'day.now', keys: 'n', scope: 'day', group: 'Pañcāṅga and Transit', label: 'Today (Pañcāṅga), now (Transit)', handler: 'element', gated: true },
  { id: 'palette.move', keys: 'arrowup arrowdown', scope: 'palette', group: 'Command palette', label: 'Move', handler: 'element' },
  { id: 'palette.run', keys: 'enter', scope: 'palette', group: 'Command palette', label: 'Run, and close', handler: 'element' },
  { id: 'palette.keep', keys: 'mod+enter', scope: 'palette', group: 'Command palette', label: 'Run, and keep the palette open', handler: 'element' },
  { id: 'palette.close', keys: 'escape', scope: 'palette', group: 'Command palette', label: 'Close', handler: 'element' },
]

/** Plain keys (no ⌘/Ctrl/⌥): inert while typing and when `singleKeyShortcuts` is off (D29). Esc is never inert. */
export function isSingleKey(chord: string): boolean {
  if (chord === 'escape') return false
  return !/(^|\+)(mod|ctrl|alt)\+/.test(chord)
}

/** The minimal event shape `chordOf` reads (a DOM KeyboardEvent satisfies it). */
export interface KeyEventLike {
  key: string
  code: string
  metaKey: boolean
  ctrlKey: boolean
  altKey: boolean
  shiftKey: boolean
}

/**
 * Canonical chord of a key event: letters and digits by physical key (`code`, so ⌥ combinations that type symbols
 * still read as their letter), `,` and `.` by code too (Shift is kept, Pañcāṅga ⇧, steps a week), other printable
 * keys by `key` with Shift dropped (`?` is Shift+/ on most layouts).
 */
export function chordOf(e: KeyEventLike, mac: boolean): string {
  let key: string
  let keepShift = true
  const letter = /^Key([A-Z])$/.exec(e.code)
  const digit = /^(?:Digit|Numpad)([0-9])$/.exec(e.code)
  if (letter) key = letter[1]!.toLowerCase()
  else if (digit) key = digit[1]!
  else if (e.code === 'Comma') key = ','
  else if (e.code === 'Period') key = '.'
  else {
    key = e.key === ' ' ? 'space' : e.key.toLowerCase()
    if (key.length === 1) keepShift = false
  }
  const mods: string[] = []
  const mod = mac ? e.metaKey : e.ctrlKey
  if (mac && e.ctrlKey) mods.push('ctrl')
  if (e.altKey) mods.push('alt')
  if (e.shiftKey && keepShift) mods.push('shift')
  if (mod) mods.push('mod')
  return [...mods, key].join('+')
}

export interface KeyState {
  /** A text field, select or contenteditable has focus. */
  typing: boolean
  /** `display.ui.singleKeyShortcuts` (D29). */
  singleKeys: boolean
  /** Digits typed after `v`, or null when no sequence is pending. */
  seq: string | null
}

export type KeyAction = { kind: 'run'; binding: KeyBinding } | { kind: 'seq'; seq: string } | { kind: 'commit-seq'; seq: string } | { kind: 'cancel-seq' } | null

/**
 * What a chord does in the active scopes (most specific first). Element-handled bindings never resolve here: the
 * focused widget sees the key first and the shell ignores it.
 */
export function resolveKey(table: readonly KeyBinding[], chord: string, scopes: readonly KeyScope[], st: KeyState): KeyAction {
  if (st.seq !== null) {
    if (/^[0-9]$/.test(chord)) return st.seq.length < 2 ? { kind: 'seq', seq: st.seq + chord } : { kind: 'commit-seq', seq: st.seq }
    if (chord === 'enter') return { kind: 'commit-seq', seq: st.seq }
    return { kind: 'cancel-seq' }
  }
  if (isSingleKey(chord) && (st.typing || !st.singleKeys)) return null
  for (const scope of scopes) {
    const b = table.find((k) => k.scope === scope && k.handler === 'shell' && k.keys === chord)
    if (!b) continue
    if (b.id === 'varga.sequence') return { kind: 'seq', seq: '' }
    return { kind: 'run', binding: b }
  }
  return null
}

/** Duplicate chords within one scope (`scope:chord` list); empty when the table is sound. */
export function findDuplicates(table: readonly KeyBinding[]): string[] {
  const seen = new Set<string>()
  const dup: string[] = []
  for (const b of table) {
    if (b.handler !== 'shell') continue
    const k = `${b.scope}:${b.keys}`
    if (seen.has(k)) dup.push(k)
    seen.add(k)
  }
  return dup
}

/** One visible key cap: an icon for ⌘ ⌥ ⇧ ⌃ ↵ ← → ↑ ↓ ⇥ (not in any bundled font), text otherwise. */
export type KeyCap = { icon: 'cmd' | 'option' | 'shift' | 'ctrl' | 'enter' | 'arrowl' | 'arrowr' | 'arrowu' | 'arrowd' | 'tab'; name: string } | { text: string; name: string }

const CAP_ICON: Record<string, KeyCap> = {
  mod: { icon: 'cmd', name: 'Command' },
  alt: { icon: 'option', name: 'Option' },
  shift: { icon: 'shift', name: 'Shift' },
  ctrl: { icon: 'ctrl', name: 'Control' },
  enter: { icon: 'enter', name: 'Return' },
  arrowleft: { icon: 'arrowl', name: 'Left arrow' },
  arrowright: { icon: 'arrowr', name: 'Right arrow' },
  arrowup: { icon: 'arrowu', name: 'Up arrow' },
  arrowdown: { icon: 'arrowd', name: 'Down arrow' },
  tab: { icon: 'tab', name: 'Tab' },
  // Named keys read as a Mac keyboard prints them: lower case (esc, space, home, end).
  escape: { text: 'esc', name: 'Escape' },
  space: { text: 'space', name: 'Space' },
  home: { text: 'home', name: 'Home' },
  end: { text: 'end', name: 'End' },
  // Punctuation a view's element binding names by key (the table's `,` and `.` separate chords and families).
  comma: { text: ',', name: 'Comma' },
  period: { text: '.', name: 'Period' },
  bracketleft: { text: '[', name: 'Left bracket' },
  bracketright: { text: ']', name: 'Right bracket' },
}

/** The keys of a chord. `+` is the separator, so the plus key itself is a lone `+` or a trailing `++` (`mod++`). */
function chordParts(chord: string): string[] {
  if (chord === '+') return ['+']
  if (chord.endsWith('++')) return [...chord.slice(0, -2).split('+'), '+']
  return chord.split('+')
}

/** Spoken names of punctuation keys (a screen reader may skip or misread the bare glyph). */
const CAP_NAME: Record<string, string> = { '-': 'Minus', '=': 'Equals', '?': 'Question mark', ',': 'Comma', '.': 'Period', '/': 'Slash' }

/**
 * Key caps of one chord (`alt+mod+i` → ⌥ ⌘ I). On other platforms `mod` reads Ctrl. The minus key is `-` in the
 * table (the `key` it types, and its `aria-keyshortcuts` value) and one glyph on every cap, the minus sign U+2212 the
 * plus key's cap matches (a hyphen-minus beside `+` and `=` reads as a dash).
 */
export function keyCaps(chord: string, mac = true): KeyCap[] {
  return chordParts(chord).map((part): KeyCap => {
    if (part === '+') return { text: '+', name: 'Plus' }
    if (part === '-') return { text: '−', name: 'Minus' }
    if (part === 'mod' && !mac) return { text: 'Ctrl', name: 'Control' }
    const c = CAP_ICON[part]
    if (c) return c
    const text = part.length === 1 ? part.toUpperCase() : part
    return { text, name: CAP_NAME[part] ?? text }
  })
}

/** A chord in words for screen readers (`alt+mod+i` → `Option-Command-I`, `?` → `Question mark`). */
export function spokenChord(chord: string, mac = true): string {
  return keyCaps(chord, mac)
    .map((c) => c.name)
    .join('-')
}

/**
 * A binding's keys in words, as the shortcuts sheet shows them: a family by its first and last chord (`1 to 7`,
 * `Command-1 to Command-9`), a described family as written (`1 to 9, 0, Minus, Equals`; the view digits `1 to 8`,
 * or `1 to 5, 7, 8` were a section absent), several chords as a list (`Left arrow, Right arrow, Up arrow, Down arrow`).
 */
export function spokenKeys(keys: string, last?: string): string {
  if (last) return `${spokenChord(keys)} to ${spokenChord(last)}`
  if (keys.includes('…') || keys.includes(', ')) return keys.replace(/[^\s,…]+/g, (k) => spokenChord(k)).replace(/…/g, 'to')
  return keys
    .split(' ')
    .filter(Boolean)
    .map((k) => spokenChord(k))
    .join(', ')
}

/** Text for `aria-keyshortcuts` (WAI-ARIA names: Meta, Control, Alt, Shift). */
export function ariaKeys(chord: string, mac = true): string {
  return chordParts(chord)
    .map((p) => (p === '+' ? 'Plus' : p === 'mod' ? (mac ? 'Meta' : 'Control') : p === 'ctrl' ? 'Control' : p === 'alt' ? 'Alt' : p === 'shift' ? 'Shift' : p.length === 1 ? p.toUpperCase() : p))
    .join('+')
}

export function bindingFor(id: string, arg?: number): KeyBinding | undefined {
  return KEYMAP.find((b) => b.id === id && (arg === undefined || b.arg === arg))
}
