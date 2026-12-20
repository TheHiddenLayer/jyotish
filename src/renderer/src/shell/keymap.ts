/**
 * The single keyboard table (plan-redesign §5, DESIGN §6). DOM-free: the shell's dispatcher (AppShell) turns a
 * KeyboardEvent into a chord with `chordOf` and asks `resolveKey` what to do; test/ui/keymap.test.ts checks the table
 * (no duplicate chord within a scope) and the D29 rule (`display.ui.singleKeyShortcuts = false` makes every
 * plain-letter and digit shortcut inert; while a `v`+digits sequence is pending, digit view switching is suspended).
 *
 * Only bindings that work are listed (an omitted feature has no key). Element-level keys handled by the focused
 * widget itself (chart roving, tree grid, timeline) are listed with `handler: 'element'` for the shortcuts sheet, and
 * so is every key a view handles and advertises with a keycap (Daśā ← → ↑ ↓ N, Vargas G M [ ], Pañcāṅga and Transit
 * , . G N), and every key an instrument card handles (scope `instrument`, a group per card): the sheet lists every key
 * the screens show a cap for. A view's or a card's plain keys obey D29 like the shell's (`gated`).
 */
import { SECTION_DEFS, type SectionId } from './viewRegistry'

/**
 * Scopes, most specific first when resolving. `chart` = a chart tab is showing and no text field has focus;
 * `instrument` = an instrument card has focus (INSTRUMENTS-PORT §4.9): its keys are the card's own, listed here only.
 */
export type KeyScope = 'global' | 'chart' | 'chart-focus' | 'dashas' | 'vargas' | 'yogas' | 'day' | 'instrument' | 'palette'

/** The shortcuts sheet's groups; an instrument's group is the card's name (U1.md Keys: one group per instrument). */
export type KeyGroup =
  | 'General'
  | 'Charts and tabs'
  | 'Views'
  | 'Inside a chart'
  | 'Daśā'
  | 'Vargas'
  | 'Yogas'
  | 'Pañcāṅga and Transit'
  | 'Sandhi Ladder'
  | 'Bhāveśa Web'
  | 'Varga Strata'
  | 'Bhāva River'
  | 'Kakṣyā Field'
  | 'Yoga Figures'
  | 'Kāraka Ladder'
  | 'Pañcāṅga Orrery'
  | 'Gocara Strands'
  | 'Sūryāntara Dial'
  | 'Command palette'

/**
 * The shortcuts sheet's groups in reading order (ShortcutsSheet): two balanced columns, the shell's and a chart's keys,
 * then each view's, each instrument card's in the view bar's order of their hosts (Overview's Sandhi Ladder and
 * Bhāveśa Web, Vargas, Daśā, Transit, Strength with its Aṣṭakavarga before its Gati, Yogas, Jaimini, Pañcāṅga), and the
 * palette's. Every group a binding names is here, so the sheet never leaves a card's keys out (test/ui/keymap.test.ts).
 */
export const SHEET_GROUPS: readonly KeyGroup[] = [
  'General',
  'Charts and tabs',
  'Views',
  'Inside a chart',
  'Daśā',
  'Vargas',
  'Yogas',
  'Pañcāṅga and Transit',
  'Sandhi Ladder',
  'Bhāveśa Web',
  'Varga Strata',
  'Bhāva River',
  'Gocara Strands',
  'Kakṣyā Field',
  'Sūryāntara Dial',
  'Yoga Figures',
  'Kāraka Ladder',
  'Pañcāṅga Orrery',
  'Command palette',
]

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
  // The time bar's instant back to now (IK §10 `toNow`, the instant chip's `Now`), where the view has no N of its own
  { id: 'instant.now', keys: 'n', scope: 'chart', group: 'Views', label: 'The time bar’s instant back to now (where the view has no N of its own)', handler: 'shell' },
  { id: 'chart.cells', keys: 'arrowleft arrowright arrowup arrowdown', scope: 'chart-focus', group: 'Inside a chart', label: 'Move between chart cells', handler: 'element' },
  { id: 'chart.jump', keys: '1 … 9, 0, -, =', scope: 'chart-focus', group: 'Inside a chart', label: 'Jump to sign or house 1 … 12', handler: 'element' },
  { id: 'chart.homeEnd', keys: 'home end', scope: 'chart-focus', group: 'Inside a chart', label: 'Lagna cell, 7th house', handler: 'element' },
  { id: 'chart.select', keys: 'enter space', scope: 'chart-focus', group: 'Inside a chart', label: 'Select the focused cell or graha', handler: 'element' },
  // The view's arrows are not gated: D29 covers plain letters and digits only (plan-final.md), as `chart.cells`.
  { id: 'dasha.sibling', keys: 'arrowleft arrowright', scope: 'dashas', group: 'Daśā', label: 'Previous or next period at the same level (Sibling)', handler: 'element' },
  { id: 'dasha.level', keys: 'arrowup arrowdown', scope: 'dashas', group: 'Daśā', label: 'Up to the parent period, down to the running or first sub-period (Level)', handler: 'element' },
  { id: 'dasha.now', keys: 'n', scope: 'dashas', group: 'Daśā', label: 'Focus the running period, the time bar’s instant back to now (Now)', handler: 'element', gated: true },
  { id: 'timeline.zoom', keys: '+ -', scope: 'dashas', group: 'Daśā', label: 'Zoom the daśā timeline (arrows pan, Home centres on now)', handler: 'element' },
  { id: 'vargas.grid', keys: 'g', scope: 'vargas', group: 'Vargas', label: 'Grid: every varga as a chart', handler: 'element', gated: true },
  { id: 'vargas.matrix', keys: 'm', scope: 'vargas', group: 'Vargas', label: 'Matrix: every varga sign', handler: 'element', gated: true },
  { id: 'vargas.step', keys: 'bracketleft bracketright', scope: 'vargas', group: 'Vargas', label: 'Previous or next varga in an enlarged chart', handler: 'element', gated: true },
  { id: 'vargas.strata', keys: 'shift+s', scope: 'vargas', group: 'Vargas', label: 'Strata: each graha’s Viṃśopaka, varga by varga', handler: 'element', gated: true },
  // The Yogas list's own keys (S2 §8): widget keys of a focused listbox, as `chart.cells`, so not gated (D29 gates plain
  // letters and digits only); the list never takes ←, →, letters or digits, which stay the shell's.
  { id: 'yogas.move', keys: 'arrowup arrowdown', scope: 'yogas', group: 'Yogas', label: 'Previous or next yoga in the list', handler: 'element' },
  { id: 'yogas.ends', keys: 'home end', scope: 'yogas', group: 'Yogas', label: 'First or last yoga in the list', handler: 'element' },
  { id: 'day.step', keys: 'comma period', scope: 'day', group: 'Pañcāṅga and Transit', label: 'A day earlier or later', handler: 'element', gated: true },
  { id: 'day.week', keys: 'shift+comma shift+period', scope: 'day', group: 'Pañcāṅga and Transit', label: 'A week earlier or later', handler: 'element', gated: true },
  { id: 'day.date', keys: 'g', scope: 'day', group: 'Pañcāṅga and Transit', label: 'Go to a date: the date field', handler: 'element', gated: true },
  { id: 'day.now', keys: 'n', scope: 'day', group: 'Pañcāṅga and Transit', label: 'Today (Pañcāṅga), now (Transit)', handler: 'element', gated: true },
  // The instrument cards' own keys (INSTRUMENTS-PORT §4.9, kit/keys.ts), one group per card in the view bar's order of
  // their hosts (Overview, Vargas, Transit, Strength with its Aṣṭakavarga before its Gati, Yogas, Jaimini, Pañcāṅga): each card
  // takes them while focus is inside it, and `gated` marks the plain keys the card gates (D29).
  // The Sandhi Ladder (Overview, IN-sandhi §6): the card's keys, then the row list's, the varga bar's and the probe's.
  { id: 'sandhi.probe', keys: 'arrowleft arrowright', scope: 'instrument', group: 'Sandhi Ladder', label: 'The probe a minute earlier or later; row list: the probe to the row’s stretch before or after; varga bar: the previous or next varga', handler: 'element' },
  { id: 'sandhi.fine', keys: 'shift+arrowleft shift+arrowright', scope: 'instrument', group: 'Sandhi Ladder', label: 'The probe 10 seconds earlier or later', handler: 'element' },
  { id: 'sandhi.flip', keys: 'bracketleft bracketright', scope: 'instrument', group: 'Sandhi Ladder', label: 'The probe to the previous or next listed flip', handler: 'element', gated: true },
  { id: 'sandhi.home', keys: 'home', scope: 'instrument', group: 'Sandhi Ladder', label: 'The probe back to the recorded time (outside the row list and the varga bar)', handler: 'element' },
  { id: 'sandhi.pin', keys: 'p', scope: 'instrument', group: 'Sandhi Ladder', label: 'Pin the probe’s time (at most 3)', handler: 'element', gated: true },
  { id: 'sandhi.window', keys: '+ = -', scope: 'instrument', group: 'Sandhi Ladder', label: 'A wider or narrower window', handler: 'element', gated: true },
  { id: 'sandhi.all', keys: 'e', scope: 'instrument', group: 'Sandhi Ladder', label: 'All sixteen Lagnas, or back (while the Lagna is computed)', handler: 'element', gated: true },
  { id: 'sandhi.escape', keys: 'escape', scope: 'instrument', group: 'Sandhi Ladder', label: 'Back to the recorded time, then clear the selection, then close', handler: 'element' },
  { id: 'sandhi.rows', keys: 'arrowup arrowdown', scope: 'instrument', group: 'Sandhi Ladder', label: 'Row list: the previous or next row; probe: a minute later or earlier', handler: 'element' },
  { id: 'sandhi.page', keys: 'pageup pagedown', scope: 'instrument', group: 'Sandhi Ladder', label: 'Probe: 10 minutes later or earlier', handler: 'element' },
  { id: 'sandhi.ends', keys: 'home end', scope: 'instrument', group: 'Sandhi Ladder', label: 'Row list or varga bar: the first or last row or varga', handler: 'element' },
  { id: 'sandhi.select', keys: 'enter', scope: 'instrument', group: 'Sandhi Ladder', label: 'Select the focused row or varga', handler: 'element' },
  // The Bhāveśa Web (Overview's third slot, IN-bhavesha §6): one Tab stop over the twelve bhāvas.
  { id: 'bhavesha.move', keys: 'arrowleft arrowright arrowup arrowdown', scope: 'instrument', group: 'Bhāveśa Web', label: 'The next or previous bhāva', handler: 'element' },
  { id: 'bhavesha.ends', keys: 'home end', scope: 'instrument', group: 'Bhāveśa Web', label: 'Bhāva 1 or 12', handler: 'element' },
  { id: 'bhavesha.select', keys: 'enter space', scope: 'instrument', group: 'Bhāveśa Web', label: 'Focus the bhāva (the chart fills it, the inspector opens it), or clear it', handler: 'element' },
  { id: 'bhavesha.follow', keys: 'f', scope: 'instrument', group: 'Bhāveśa Web', label: 'Follow the chain one hop: from the focused bhāva, a selected graha’s, or bhāva 1 (also the palette’s Follow the lords’ chain)', handler: 'element', gated: true },
  { id: 'bhavesha.rest', keys: 'escape', scope: 'instrument', group: 'Bhāveśa Web', label: 'End the follow, then clear the focus', handler: 'element' },
  // The Varga Strata (Vargas, IN-strata §7): one Tab stop over the cells.
  { id: 'strata.move', keys: 'arrowleft arrowright arrowup arrowdown', scope: 'instrument', group: 'Varga Strata', label: 'The varga to the left or right, the graha above or below', handler: 'element' },
  { id: 'strata.ends', keys: 'home end', scope: 'instrument', group: 'Varga Strata', label: 'The first or last varga of the row', handler: 'element' },
  { id: 'strata.open', keys: 'enter', scope: 'instrument', group: 'Varga Strata', label: 'Open the cell’s varga enlarged', handler: 'element' },
  { id: 'strata.select', keys: 'space', scope: 'instrument', group: 'Varga Strata', label: 'Select the cell’s graha', handler: 'element' },
  // The Bhāva River (Daśā, Lanes · Bhāva; IN-river §6): one Tab stop over the rows; on a Viṃśottarī row ← → ↑ ↓ N are the
  // Daśā keys, on an opt-in row the arrows are the river's (ruling C45); the control row's caps (Boundary, Zoom, All
  // three) are the gated keys' buttons.
  { id: 'river.boundary', keys: 'bracketleft bracketright', scope: 'instrument', group: 'Bhāva River', label: 'The instant to the previous or next boundary at the deepest drawn level, the window following', handler: 'element', gated: true },
  { id: 'river.zoom', keys: '+ = -', scope: 'instrument', group: 'Bhāva River', label: 'Zoom in (+ or =) or out (−), from one month to the whole life', handler: 'element', gated: true },
  { id: 'river.allThree', keys: 'a shift+a', scope: 'instrument', group: 'Bhāva River', label: 'The next or last span where all three levels link to X, its first pratyantardaśā selected', handler: 'element', gated: true },
  { id: 'river.select', keys: 'enter space', scope: 'instrument', group: 'Bhāva River', label: 'On a row, select its period at the view instant (Enter or Space); on the X picker, select bhāva X (Enter)', handler: 'element' },
  { id: 'river.rows', keys: 'arrowup arrowdown arrowleft arrowright', scope: 'instrument', group: 'Bhāva River', label: 'On an opt-in row: the row above or below, or its system’s previous or next period, selected; Down from the deepest Viṃśottarī row goes on to the first opt-in row', handler: 'element' },
  { id: 'river.scroll', keys: 'pageup pagedown space home end', scope: 'instrument', group: 'Bhāva River', label: 'With the opt-in rows shown, the scrolled drawing: a page up or down, or to its top or end', handler: 'element' },
  // The Gocara Strands (Transit, IN-strands §6): one Tab stop, the plot.
  { id: 'strands.day', keys: 'arrowleft arrowright', scope: 'instrument', group: 'Gocara Strands', label: 'The instant a day earlier or later', handler: 'element' },
  { id: 'strands.month', keys: 'shift+arrowleft shift+arrowright', scope: 'instrument', group: 'Gocara Strands', label: 'The instant a month earlier or later', handler: 'element' },
  { id: 'strands.event', keys: 'bracketleft bracketright', scope: 'instrument', group: 'Gocara Strands', label: 'The previous or next station or sign crossing of a shown strand', handler: 'element', gated: true },
  { id: 'strands.zoom', keys: '+ = -', scope: 'instrument', group: 'Gocara Strands', label: 'A narrower or wider window about the instant (1 to 120 months)', handler: 'element', gated: true },
  { id: 'strands.strand', keys: 'arrowup arrowdown', scope: 'instrument', group: 'Gocara Strands', label: 'Select the previous or next strand’s graha', handler: 'element' },
  { id: 'strands.now', keys: 'n', scope: 'instrument', group: 'Gocara Strands', label: 'Back to now', handler: 'element', gated: true },
  { id: 'strands.ref', keys: 'r shift+r', scope: 'instrument', group: 'Gocara Strands', label: 'The next or previous reference: Candra, Lagna, Meṣa 0°', handler: 'element', gated: true },
  { id: 'strands.select', keys: 'enter space', scope: 'instrument', group: 'Gocara Strands', label: 'Select the first strand’s graha, or clear the selection', handler: 'element' },
  // the companion's Ledger (IN-strands §2): one Tab stop, its rows roving
  { id: 'strands.ledger', keys: 'arrowup arrowdown home end', scope: 'instrument', group: 'Gocara Strands', label: 'In the Ledger: the previous or next row, the first or the last', handler: 'element' },
  // The Kakṣyā Field (Strength · Aṣṭakavarga, IN-kakshya §8).
  { id: 'kakshya.sign', keys: 'arrowleft arrowright', scope: 'instrument', group: 'Kakṣyā Field', label: 'The previous or next sign', handler: 'element' },
  { id: 'kakshya.ring', keys: 'arrowup arrowdown', scope: 'instrument', group: 'Kakṣyā Field', label: 'The ring in or out (Field); another graha’s ring, previewed (Graha)', handler: 'element' },
  { id: 'kakshya.select', keys: 'enter space', scope: 'instrument', group: 'Kakṣyā Field', label: 'Select the cell’s graha', handler: 'element' },
  { id: 'kakshya.mode', keys: 'g', scope: 'instrument', group: 'Kakṣyā Field', label: 'Graha or Field', handler: 'element', gated: true },
  { id: 'kakshya.step', keys: 'd shift+d', scope: 'instrument', group: 'Kakṣyā Field', label: 'The active stepper’s next or previous step: the Stamp’s while it runs, else Śodhana’s (where offered)', handler: 'element', gated: true },
  { id: 'kakshya.close', keys: 'escape', scope: 'instrument', group: 'Kakṣyā Field', label: 'Close the opened Field card, end the preview, or end the Stamp', handler: 'element' },
  // The Sūryāntara Dial (Strength · Gati, IN-suryantara §5): one Tab stop over the dialled grahas.
  { id: 'suryantara.graha', keys: 'arrowup arrowdown', scope: 'instrument', group: 'Sūryāntara Dial', label: 'The next graha outward or inward', handler: 'element' },
  { id: 'suryantara.ends', keys: 'home end', scope: 'instrument', group: 'Sūryāntara Dial', label: 'The outermost or innermost graha (Śani, Candra)', handler: 'element' },
  { id: 'suryantara.select', keys: 'enter space', scope: 'instrument', group: 'Sūryāntara Dial', label: 'Select the graha (the tab’s focus)', handler: 'element' },
  { id: 'suryantara.day', keys: 'arrowleft arrowright', scope: 'instrument', group: 'Sūryāntara Dial', label: 'Transit: the time bar’s instant a day earlier or later', handler: 'element' },
  { id: 'suryantara.now', keys: 'n', scope: 'instrument', group: 'Sūryāntara Dial', label: 'Transit: back to now', handler: 'element', gated: true },
  // The Yoga Figures (Yogas, IN-yoga §13.4, §13.10): Show how, while focus is in the card; the legend, its own Tab stop.
  { id: 'yoga.how', keys: 'd shift+d', scope: 'instrument', group: 'Yoga Figures', label: 'Show how: the next or previous step', handler: 'element', gated: true },
  { id: 'yoga.rest', keys: 'escape', scope: 'instrument', group: 'Yoga Figures', label: 'Close Show how, or clear the legend’s isolated row (while one is on)', handler: 'element' },
  { id: 'yoga.legend', keys: 'arrowup arrowdown arrowleft arrowright', scope: 'instrument', group: 'Yoga Figures', label: 'The legend’s previous or next row (a clause or a cancellation)', handler: 'element' },
  { id: 'yoga.legendEnds', keys: 'home end', scope: 'instrument', group: 'Yoga Figures', label: 'The legend’s first or last row', handler: 'element' },
  { id: 'yoga.isolate', keys: 'enter space', scope: 'instrument', group: 'Yoga Figures', label: 'Isolate the row’s clause or hatch its cancellation, or clear it', handler: 'element' },
  // The Kāraka Ladder (Jaimini, IN-karaka §5).
  { id: 'karaka.rows', keys: 'arrowup arrowdown', scope: 'instrument', group: 'Kāraka Ladder', label: 'The previous or next row', handler: 'element' },
  { id: 'karaka.ends', keys: 'home end', scope: 'instrument', group: 'Kāraka Ladder', label: 'The first or last row', handler: 'element' },
  { id: 'karaka.select', keys: 'enter space', scope: 'instrument', group: 'Kāraka Ladder', label: 'Select the row’s graha, or clear it', handler: 'element' },
  { id: 'karaka.how', keys: 'd shift+d', scope: 'instrument', group: 'Kāraka Ladder', label: 'Show how: the next or previous step', handler: 'element', gated: true },
  { id: 'karaka.rest', keys: 'escape', scope: 'instrument', group: 'Kāraka Ladder', label: 'Close Show how (while it is open)', handler: 'element' },
  // The Pañcāṅga Orrery (Pañcāṅga, IN-orrery §6): one Tab stop, the dial.
  { id: 'orrery.hour', keys: 'arrowleft arrowright', scope: 'instrument', group: 'Pañcāṅga Orrery', label: 'The instant an hour earlier or later', handler: 'element' },
  { id: 'orrery.day', keys: 'shift+arrowleft shift+arrowright', scope: 'instrument', group: 'Pañcāṅga Orrery', label: 'The same clock time a civil day earlier or later', handler: 'element' },
  { id: 'orrery.moon', keys: 'bracketleft bracketright', scope: 'instrument', group: 'Pañcāṅga Orrery', label: 'The previous or next new moon (in the Year scope, of the amānta year)', handler: 'element', gated: true },
  { id: 'orrery.ring', keys: 'arrowup arrowdown', scope: 'instrument', group: 'Pañcāṅga Orrery', label: 'The ring out or in (rāśi, nakṣatra, yoga, tithi, karaṇa, outside in): its current cell named, its limb marked in the list; in the Year scope, the month before or after, its row marked in the table', handler: 'element' },
  { id: 'orrery.play', keys: 'space', scope: 'instrument', group: 'Pañcāṅga Orrery', label: 'Play or pause: a day a second (whole days under reduced motion)', handler: 'element' },
  { id: 'orrery.now', keys: 'n', scope: 'instrument', group: 'Pañcāṅga Orrery', label: 'Back to now (Today)', handler: 'element', gated: true },
  { id: 'orrery.frame', keys: 's', scope: 'instrument', group: 'Pañcāṅga Orrery', label: 'The Sky or the Sun frame (the Day scope)', handler: 'element', gated: true },
  { id: 'orrery.scope', keys: 'y', scope: 'instrument', group: 'Pañcāṅga Orrery', label: 'The Day or the Year scope', handler: 'element', gated: true },
  { id: 'orrery.select', keys: 'enter', scope: 'instrument', group: 'Pañcāṅga Orrery', label: 'Select the focused ring’s current cell (the Day scope); on a limb row’s key, select its cell', handler: 'element' },
  { id: 'orrery.rest', keys: 'escape', scope: 'instrument', group: 'Pañcāṅga Orrery', label: 'Clear the ring focus and the selection, or in the Year scope the month focus (while one is on)', handler: 'element' },
  { id: 'palette.move', keys: 'arrowup arrowdown', scope: 'palette', group: 'Command palette', label: 'Move', handler: 'element' },
  { id: 'palette.run', keys: 'enter', scope: 'palette', group: 'Command palette', label: 'Run, and close', handler: 'element' },
  { id: 'palette.keep', keys: 'mod+enter', scope: 'palette', group: 'Command palette', label: 'Run, and keep the palette open', handler: 'element' },
  { id: 'palette.close', keys: 'escape', scope: 'palette', group: 'Command palette', label: 'Close', handler: 'element' },
]

/**
 * The table while an opening tab shows (U3 §1 The opening tab): of the chart scope, the view digits (the Overview's
 * shows it, another section's says why it waits, as a press on it does) and `s`, the chart style its view bar offers.
 * The chart's other keys wait for the chart.
 */
export const OPENING_KEYMAP: readonly KeyBinding[] = KEYMAP.filter((b) => b.scope !== 'chart' || b.id === 'view.select' || b.id === 'style.cycle')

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

/** The scope of a view's own keys (the element rows it advertises), by the section that shows; null for none. */
const VIEW_SCOPE: Partial<Record<SectionId, KeyScope>> = { vargas: 'vargas', dashas: 'dashas', transits: 'day', yogas: 'yogas', panchanga: 'day' }

export function viewScope(section: SectionId): KeyScope | null {
  return VIEW_SCOPE[section] ?? null
}

/**
 * What a chord does in the active scopes (most specific first). Element-handled bindings never resolve here: the
 * focused widget sees the key first and the shell ignores it. A scope's own element row of the chord (a view's `N`,
 * the showing view's scope passed before `chart`) stands down the shell's binding of it in a wider scope, so the view
 * takes the key whichever window listener runs first.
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
    if (!b) {
      if (table.some((k) => k.scope === scope && k.handler === 'element' && k.keys.split(' ').includes(chord))) return null
      continue
    }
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
  // Named keys read as a Mac keyboard prints them: lower case (esc, space, home, end, page up).
  escape: { text: 'esc', name: 'Escape' },
  space: { text: 'space', name: 'Space' },
  home: { text: 'home', name: 'Home' },
  end: { text: 'end', name: 'End' },
  pageup: { text: 'page up', name: 'Page Up' },
  pagedown: { text: 'page down', name: 'Page Down' },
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
