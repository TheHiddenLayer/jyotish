/**
 * The keyboard table (src/renderer/src/shell/keymap.ts; plan-redesign §5, DESIGN §6, D29): no chord is bound twice in a
 * scope; with `display.ui.singleKeyShortcuts = false` every plain-letter and digit shortcut is inert while chords with
 * ⌘ / ⌥ / Ctrl and Esc still work; nothing single-key fires while typing; a pending `v` sequence takes the digits (view
 * switching by digit is suspended) and ends on Return, a third digit or any other key; and `chordOf` reads letters and
 * digits by physical key.
 */
import { describe, expect, it } from 'vitest'
import { ariaKeys, bindingFor, chordOf, findDuplicates, isSingleKey, KEYMAP, keyCaps, OPENING_KEYMAP, resolveKey, SHEET_GROUPS, spokenChord, spokenKeys, viewScope, type KeyBinding, type KeyEventLike, type KeyState } from '../../src/renderer/src/shell/keymap'
import { SECTION_DEFS } from '../../src/renderer/src/shell/viewRegistry'

const ev = (key: string, code: string, mods: Partial<Pick<KeyEventLike, 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey'>> = {}): KeyEventLike => ({
  key,
  code,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...mods,
})
const ON: KeyState = { typing: false, singleKeys: true, seq: null }
const CHART = ['chart', 'global'] as const
const shellBindings = KEYMAP.filter((b) => b.handler === 'shell')
const ran = (a: ReturnType<typeof resolveKey>): KeyBinding | null => (a?.kind === 'run' ? a.binding : null)

describe('keymap table', () => {
  it('binds no chord twice within a scope', () => {
    expect(findDuplicates(KEYMAP)).toEqual([])
  })

  it('findDuplicates reports a seeded duplicate (the check is not vacuous)', () => {
    const dup: KeyBinding = { id: 'x', keys: 'mod+k', scope: 'global', group: 'General', label: 'x', handler: 'shell' }
    expect(findDuplicates([...KEYMAP, dup])).toEqual(['global:mod+k'])
  })

  it('every shell binding resolves to itself in its own scope (no binding is shadowed)', () => {
    for (const b of shellBindings) {
      const a = resolveKey(KEYMAP, b.keys, [b.scope, 'global'], ON)
      if (b.id === 'varga.sequence') expect(a).toEqual({ kind: 'seq', seq: '' })
      else expect(ran(a), b.keys).toBe(b)
    }
  })

  it('digits 1–8 select views in the chart scope; ⌘1–⌘9 select chart tabs globally', () => {
    // One binding per registry section, its fixed digit (the shell runs it only while the section is present).
    expect(KEYMAP.filter((b) => b.id === 'view.select').map((b) => b.arg)).toEqual(SECTION_DEFS.map((s) => s.digit))
    for (let n = 1; n <= 8; n++) expect(ran(resolveKey(KEYMAP, String(n), CHART, ON))).toMatchObject({ id: 'view.select', arg: n })
    expect(resolveKey(KEYMAP, '9', CHART, ON)).toBeNull()
    for (let n = 1; n <= 9; n++) expect(ran(resolveKey(KEYMAP, `mod+${n}`, ['global'], ON))).toMatchObject({ id: 'tab.select', arg: n })
    // Outside a chart (Home, Settings, the intake) the view digits do nothing.
    expect(resolveKey(KEYMAP, '1', ['global'], ON)).toBeNull()
  })

  it('element-handled keys never resolve in the shell (the focused widget owns them)', () => {
    for (const b of KEYMAP.filter((k) => k.handler === 'element')) {
      for (const chord of b.keys.split(' ')) expect(ran(resolveKey(KEYMAP, chord, [b.scope, 'chart', 'global'], ON))?.handler ?? 'none').not.toBe('element')
    }
  })

  it('lists every key a view advertises with a keycap (Daśā N and arrows, Vargas G M [ ], Pañcāṅga and Transit , . G N)', () => {
    const keysIn = (scope: string): string[] => KEYMAP.filter((b) => b.scope === scope).flatMap((b) => b.keys.split(' '))
    expect(keysIn('dashas')).toEqual(expect.arrayContaining(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'n']))
    expect(keysIn('vargas')).toEqual(expect.arrayContaining(['g', 'm', 'bracketleft', 'bracketright']))
    expect(keysIn('day')).toEqual(expect.arrayContaining(['comma', 'period', 'shift+comma', 'shift+period', 'g', 'n']))
    // A view's single keys obey D29 like the shell's: the sheet dims them when single-key shortcuts are off.
    for (const b of KEYMAP.filter((k) => k.scope === 'vargas' || k.scope === 'day' || k.id === 'dasha.now')) expect(b.gated, b.id).toBe(true)
    expect(keyCaps('bracketleft').map((c) => ('text' in c ? c.text : c.icon))).toEqual(['['])
    expect(keyCaps('shift+period').map((c) => ('text' in c ? c.text : c.icon))).toEqual(['shift', '.'])
    expect(spokenKeys('comma period')).toBe('Comma, Period')
  })

  it('lists every instrument card’s keys in a group of its own, gated exactly where the card gates them (U1.md Keys)', () => {
    const inGroup = (g: KeyBinding['group']): KeyBinding[] => KEYMAP.filter((b) => b.group === g)
    const chords = (g: KeyBinding['group']): string[] => inGroup(g).flatMap((b) => b.keys.split(' '))
    // IN-sandhi §6: the card's keys, the row list's, the varga bar's and the probe's
    expect(chords('Sandhi Ladder')).toEqual(['arrowleft', 'arrowright', 'shift+arrowleft', 'shift+arrowright', 'bracketleft', 'bracketright', 'home', 'p', '+', '=', '-', 'e', 'escape', 'arrowup', 'arrowdown', 'pageup', 'pagedown', 'home', 'end', 'enter'])
    // IN-strata §7 (instruments/strata/keys.ts `strataKeys`): the moves, Enter and Space
    expect(chords('Varga Strata')).toEqual(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'home', 'end', 'enter', 'space'])
    // IN-kakshya §8: sign, ring, select, G, D and ⇧D, Esc
    expect(chords('Kakṣyā Field')).toEqual(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'enter', 'space', 'g', 'd', 'shift+d', 'escape'])
    // IN-karaka §5: rows, ends, select, D and ⇧D, esc
    expect(chords('Kāraka Ladder')).toEqual(['arrowup', 'arrowdown', 'home', 'end', 'enter', 'space', 'd', 'shift+d', 'escape'])
    // IN-yoga §5, §13.4, §13.10: Show how's D and ⇧D, esc; the legend's rows (↑/↓ and ←/→), ends, Enter and Space
    expect(chords('Yoga Figures')).toEqual(['d', 'shift+d', 'escape', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'home', 'end', 'enter', 'space'])
    // IN-bhavesha §10: the moves, the ends, Enter and Space, F (follow), esc
    expect(chords('Bhāveśa Web')).toEqual(['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'home', 'end', 'enter', 'space', 'f', 'escape'])
    // IN-river §6: Boundary [ ], Zoom + = −, All three A ⇧A, select Enter Space, the opt-in rows' arrows, the scrolled
    // drawing's Page Up, Page Down, Space, Home and End
    expect(chords('Bhāva River')).toEqual(['bracketleft', 'bracketright', '+', '=', '-', 'a', 'shift+a', 'enter', 'space', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'pageup', 'pagedown', 'space', 'home', 'end'])
    // IN-strands §6: a day, a month, the previous or next event, zoom, the strand, N, the reference, select; the Ledger's rows
    expect(chords('Gocara Strands')).toEqual(['arrowleft', 'arrowright', 'shift+arrowleft', 'shift+arrowright', 'bracketleft', 'bracketright', '+', '=', '-', 'arrowup', 'arrowdown', 'n', 'r', 'shift+r', 'enter', 'space', 'arrowup', 'arrowdown', 'home', 'end'])
    // IN-suryantara §5: the graha outward or inward, the ends, select, Transit's day and N
    expect(chords('Sūryāntara Dial')).toEqual(['arrowup', 'arrowdown', 'home', 'end', 'enter', 'space', 'arrowleft', 'arrowright', 'n'])
    // IN-orrery §6: an hour, a civil day, the new moon, the ring, Play, N, the frame, the scope, select (Enter, ruling
    // C70), Escape (ten rows)
    expect(chords('Pañcāṅga Orrery')).toEqual(['arrowleft', 'arrowright', 'shift+arrowleft', 'shift+arrowright', 'bracketleft', 'bracketright', 'arrowup', 'arrowdown', 'space', 'n', 's', 'y', 'enter', 'escape'])
    // every instrument row is in a card's own group, never pooled with the shell's or a view's, and every card group
    // holds instrument rows only: the ten cards above, one group each
    const cards = KEYMAP.filter((b) => b.scope === 'instrument')
    const cardGroups = new Set(cards.map((b) => b.group))
    const TEN = ['Sandhi Ladder', 'Bhāveśa Web', 'Varga Strata', 'Kakṣyā Field', 'Yoga Figures', 'Kāraka Ladder', 'Bhāva River', 'Gocara Strands', 'Sūryāntara Dial', 'Pañcāṅga Orrery'] as const
    expect([...cardGroups].sort()).toEqual([...TEN].sort())
    for (const g of ['General', 'Charts and tabs', 'Views', 'Inside a chart', 'Daśā', 'Vargas', 'Yogas', 'Pañcāṅga and Transit', 'Command palette'] as const) expect(cardGroups.has(g), g).toBe(false)
    for (const g of cardGroups) expect(inGroup(g).every((b) => b.scope === 'instrument'), g).toBe(true)
    for (const b of cards) {
      expect(b.handler, b.id).toBe('element')
      // kit/keys.ts gates a printable key unless the card marks it ungated: Space on a strata cell, Enter or Space on a
      // Kakṣyā cell or a Kāraka row (handled before the gate); every letter, bracket, plus and minus is gated
      const printable = b.keys.split(' ').some((k) => /^(shift\+)?[a-z]$|^[[\]+-]$|^bracket/.test(k))
      expect(b.gated === true, b.id).toBe(printable)
    }
    // the Vargas view's own layout key for the strata (R2), dimmed with the view's other plain keys
    expect(bindingFor('vargas.strata')).toMatchObject({ keys: 'shift+s', scope: 'vargas', group: 'Vargas', handler: 'element', gated: true })
    expect(keyCaps('pageup').map((c) => ('text' in c ? c.text : c.icon))).toEqual(['page up'])
    expect(spokenKeys('pageup pagedown')).toBe('Page Up, Page Down')
    expect(spokenKeys('shift+arrowleft shift+arrowright')).toBe('Shift-Left arrow, Shift-Right arrow')
  })

  it('the shortcuts sheet heads a group for every group a binding names, and no other (a card added to the table is listed)', () => {
    // review 3 (IN-bhavesha §10): the table held the Bhāveśa Web's five rows and the sheet, whose groups were its own list,
    // showed none of them
    const named = [...new Set(KEYMAP.map((b) => b.group))]
    expect([...SHEET_GROUPS].sort()).toEqual(named.sort())
    expect(new Set(SHEET_GROUPS).size).toBe(SHEET_GROUPS.length)
    // the two Overview cards first among the cards, in the view bar's order of their hosts; the palette last
    expect(SHEET_GROUPS.slice(8, 10)).toEqual(['Sandhi Ladder', 'Bhāveśa Web'])
    expect(SHEET_GROUPS[SHEET_GROUPS.length - 1]).toBe('Command palette')
  })

  it('N puts the time bar’s instant back to now, except in a view that binds N itself (IK §10, §14)', () => {
    // the shell's N in the chart scope, a gated plain key, listed under Views
    expect(bindingFor('instant.now')).toMatchObject({ keys: 'n', scope: 'chart', group: 'Views', handler: 'shell' })
    expect(ran(resolveKey(KEYMAP, 'n', CHART, ON))?.id).toBe('instant.now')
    // the views whose N is their own (Daśā's Now, Pañcāṅga's Today, Transit's now) pass their scope first, and their
    // element row of N stands the shell's down, whichever window listener runs first
    for (const section of ['dashas', 'panchanga', 'transits'] as const) {
      const own = viewScope(section)
      expect(own, section).not.toBeNull()
      expect(resolveKey(KEYMAP, 'n', [own!, ...CHART], ON), section).toBeNull()
    }
    // a view with keys of its own but no N keeps the shell's (the Yogas list, Vargas), as the Overview, with none, does
    for (const section of ['yogas', 'vargas'] as const) expect(ran(resolveKey(KEYMAP, 'n', [viewScope(section)!, ...CHART], ON))?.id, section).toBe('instant.now')
    expect(viewScope('overview')).toBeNull()
    // a view's scope shadows only the chords it binds: its other keys still reach the chart scope
    expect(ran(resolveKey(KEYMAP, 's', [viewScope('dashas')!, ...CHART], ON))?.id).toBe('style.cycle')
    expect(ran(resolveKey(KEYMAP, '2', [viewScope('panchanga')!, ...CHART], ON))).toMatchObject({ id: 'view.select', arg: 2 })
    // gated with the shell's other plain keys (D29) and inert while typing
    expect(resolveKey(KEYMAP, 'n', CHART, { ...ON, singleKeys: false })).toBeNull()
    expect(resolveKey(KEYMAP, 'n', CHART, { ...ON, typing: true })).toBeNull()
  })

  it('an opening tab answers its view digits and s, and the chart’s other keys wait for the chart (U3 §1 The opening tab)', () => {
    // every digit reaches the shell, which shows the Overview or says why another section waits (AppShell view.select)
    for (let n = 1; n <= 8; n++) expect(ran(resolveKey(OPENING_KEYMAP, String(n), CHART, ON))).toMatchObject({ id: 'view.select', arg: n })
    // s, the chart style the view bar draws on the Overview, acts; d, v and n do nothing
    expect(ran(resolveKey(OPENING_KEYMAP, 's', CHART, ON))?.id).toBe('style.cycle')
    for (const k of ['d', 'v', 'n']) expect(resolveKey(OPENING_KEYMAP, k, CHART, ON), k).toBeNull()
    // the global keys and every other scope are the full table's
    expect(OPENING_KEYMAP.filter((b) => b.scope !== 'chart')).toEqual(KEYMAP.filter((b) => b.scope !== 'chart'))
    expect(ran(resolveKey(OPENING_KEYMAP, 'mod+k', CHART, ON))?.id).toBe('palette.open')
    // gated with the other plain keys (D29)
    expect(resolveKey(OPENING_KEYMAP, '2', CHART, { ...ON, singleKeys: false })).toBeNull()
  })

  it('bindingFor finds a binding by id and argument', () => {
    expect(bindingFor('palette.open')?.keys).toBe('mod+k')
    expect(bindingFor('view.select', 3)?.keys).toBe('3')
    expect(bindingFor('tab.select', 9)?.keys).toBe('mod+9')
    expect(bindingFor('nope')).toBeUndefined()
  })
})

describe('D29: single-key shortcuts', () => {
  const singles = shellBindings.filter((b) => isSingleKey(b.keys))
  const chords = shellBindings.filter((b) => !isSingleKey(b.keys))

  it('classifies plain keys as single and ⌘ / ⌥ / Ctrl chords and Esc as not', () => {
    // Updated (Port-C green): the time bar's N (instant.now) joins the shell's plain keys
    expect(singles.map((b) => b.keys).sort()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '?', 'd', 'n', 's', 'v'].sort())
    expect(isSingleKey('escape')).toBe(false)
    expect(isSingleKey('alt+mod+i')).toBe(false)
    expect(isSingleKey('ctrl+k')).toBe(false)
    expect(isSingleKey('shift+,')).toBe(true)
  })

  it('with singleKeyShortcuts off, every single-key binding is inert and every chord still runs', () => {
    const off: KeyState = { typing: false, singleKeys: false, seq: null }
    for (const b of singles) expect(resolveKey(KEYMAP, b.keys, [b.scope, 'global'], off), b.keys).toBeNull()
    for (const b of chords) expect(ran(resolveKey(KEYMAP, b.keys, [b.scope, 'global'], off)), b.keys).toBe(b)
  })

  it('while typing in a field, single keys are inert and chords still run', () => {
    const typing: KeyState = { typing: true, singleKeys: true, seq: null }
    for (const b of singles) expect(resolveKey(KEYMAP, b.keys, [b.scope, 'global'], typing), b.keys).toBeNull()
    expect(ran(resolveKey(KEYMAP, 'mod+k', ['global'], typing))?.id).toBe('palette.open')
    expect(ran(resolveKey(KEYMAP, 'escape', ['global'], typing))?.id).toBe('layer.close')
  })
})

describe('the v + digits sequence', () => {
  it('v starts a sequence; digits accumulate up to two; a third digit, Return or a pause commits', () => {
    expect(resolveKey(KEYMAP, 'v', CHART, ON)).toEqual({ kind: 'seq', seq: '' })
    expect(resolveKey(KEYMAP, '1', CHART, { ...ON, seq: '' })).toEqual({ kind: 'seq', seq: '1' })
    expect(resolveKey(KEYMAP, '0', CHART, { ...ON, seq: '1' })).toEqual({ kind: 'seq', seq: '10' })
    expect(resolveKey(KEYMAP, '8', CHART, { ...ON, seq: '10' })).toEqual({ kind: 'commit-seq', seq: '10' })
    expect(resolveKey(KEYMAP, 'enter', CHART, { ...ON, seq: '9' })).toEqual({ kind: 'commit-seq', seq: '9' })
  })

  it('suspends digit view switching while pending, and any other key cancels it', () => {
    for (let n = 1; n <= 8; n++) expect(resolveKey(KEYMAP, String(n), CHART, { ...ON, seq: '' })?.kind).toBe('seq')
    expect(resolveKey(KEYMAP, 's', CHART, { ...ON, seq: '2' })).toEqual({ kind: 'cancel-seq' })
    expect(resolveKey(KEYMAP, 'escape', CHART, { ...ON, seq: '2' })).toEqual({ kind: 'cancel-seq' })
  })

  it('is itself a single key: inert when D29 is off', () => {
    expect(resolveKey(KEYMAP, 'v', CHART, { ...ON, singleKeys: false })).toBeNull()
  })
})

describe('chordOf', () => {
  it('reads letters and digits by physical key, with modifiers in canonical order', () => {
    expect(chordOf(ev('k', 'KeyK', { metaKey: true }), true)).toBe('mod+k')
    expect(chordOf(ev('ˆ', 'KeyI', { metaKey: true, altKey: true }), true)).toBe('alt+mod+i') // ⌥ types a symbol on macOS
    expect(chordOf(ev('1', 'Digit1'), true)).toBe('1')
    expect(chordOf(ev('3', 'Numpad3'), true)).toBe('3')
    expect(chordOf(ev('!', 'Digit1', { shiftKey: true }), true)).toBe('shift+1')
  })

  it('keeps Shift on , and . and drops it from other printable keys (? is Shift+/)', () => {
    expect(chordOf(ev(',', 'Comma', { metaKey: true }), true)).toBe('mod+,')
    expect(chordOf(ev('<', 'Comma', { shiftKey: true }), true)).toBe('shift+,')
    expect(chordOf(ev('?', 'Slash', { shiftKey: true }), true)).toBe('?')
    expect(chordOf(ev('Escape', 'Escape'), true)).toBe('escape')
    expect(chordOf(ev('Enter', 'Enter', { metaKey: true }), true)).toBe('mod+enter')
    expect(chordOf(ev(' ', 'Space'), true)).toBe('space')
  })

  it('maps mod to ⌘ on macOS and Ctrl elsewhere; Control on macOS is its own modifier', () => {
    expect(chordOf(ev('k', 'KeyK', { ctrlKey: true }), false)).toBe('mod+k')
    expect(chordOf(ev('k', 'KeyK', { ctrlKey: true }), true)).toBe('ctrl+k')
    expect(chordOf(ev('k', 'KeyK', { metaKey: true }), false)).toBe('k')
  })
})

describe('key caps and aria-keyshortcuts', () => {
  it('draws ⌘ ⌥ ⇧ ↵ and arrows as icons (no bundled glyph) and letters as text', () => {
    expect(keyCaps('alt+mod+i')).toEqual([
      { icon: 'option', name: 'Option' },
      { icon: 'cmd', name: 'Command' },
      { text: 'I', name: 'I' },
    ])
    expect(keyCaps('mod+enter').map((c) => ('icon' in c ? c.icon : c.text))).toEqual(['cmd', 'enter'])
    expect(keyCaps('escape')).toEqual([{ text: 'esc', name: 'Escape' }])
    // One convention for named keys: lower case, as a Mac keyboard prints them.
    expect(['space', 'home', 'end'].map((k) => keyCaps(k)[0])).toEqual([
      { text: 'space', name: 'Space' },
      { text: 'home', name: 'Home' },
      { text: 'end', name: 'End' },
    ])
    expect(keyCaps('mod+k', false)[0]).toEqual({ text: 'Ctrl', name: 'Control' })
    // `+` is also the separator: the plus key alone, or last in a chord, is one cap (the sheet's daśā zoom row).
    expect(keyCaps('+')).toEqual([{ text: '+', name: 'Plus' }])
    expect(keyCaps('mod++').map((c) => ('icon' in c ? c.icon : c.text))).toEqual(['cmd', '+'])
    // The minus key is `-` in the table and one glyph on every cap, U+2212 (the chart's jump row, the daśā zoom row, the
    // Sandhi Ladder's window row and every other row that binds it).
    expect(keyCaps('-')).toEqual([{ text: '−', name: 'Minus' }])
    expect(KEYMAP.filter((b) => b.keys.includes('−')).map((b) => b.id)).toEqual([])
    const minusRows = KEYMAP.filter((b) => b.keys.split(/[\s,]+/).includes('-'))
    expect(minusRows.map((b) => b.id)).toEqual(expect.arrayContaining(['chart.jump', 'timeline.zoom', 'sandhi.window']))
    const minusCaps = minusRows.flatMap((b) => b.keys.split(/[\s,]+/).filter((k) => k === '-').flatMap((k) => keyCaps(k).map((c) => ('text' in c ? c.text : ''))))
    expect(minusCaps).toEqual(minusRows.map(() => '−'))
    for (const b of KEYMAP) for (const k of b.keys.split(' ')) for (const c of keyCaps(k)) expect('icon' in c || c.text !== '', `${b.id}: ${k}`).toBe(true)
  })

  it('names keys the WAI-ARIA way', () => {
    expect(ariaKeys('alt+mod+i')).toBe('Alt+Meta+I')
    expect(ariaKeys('mod+,')).toBe('Meta+,')
    expect(ariaKeys('mod+k', false)).toBe('Control+K')
    expect(ariaKeys('3')).toBe('3')
    expect(ariaKeys('+')).toBe('Plus')
    expect(ariaKeys('mod++')).toBe('Meta+Plus')
    expect(ariaKeys('-')).toBe('-')
  })

  it('says every chord in words for screen readers (the shortcuts sheet row headers, DESIGN §6)', () => {
    expect(spokenChord('mod+k')).toBe('Command-K')
    expect(spokenChord('alt+mod+i')).toBe('Option-Command-I')
    expect(spokenChord('mod+,')).toBe('Command-Comma')
    expect(spokenChord('?')).toBe('Question mark')
    expect(spokenChord('escape')).toBe('Escape')
    expect(spokenChord('mod+k', false)).toBe('Control-K')
    expect(spokenKeys('mod+1', 'mod+9')).toBe('Command-1 to Command-9')
    expect(spokenKeys('1', '7')).toBe('1 to 7')
    expect(spokenKeys('1 … 9, 0, -, =')).toBe('1 to 9, 0, Minus, Equals')
    expect(spokenKeys('arrowleft arrowright arrowup arrowdown')).toBe('Left arrow, Right arrow, Up arrow, Down arrow')
    expect(spokenKeys('+ -')).toBe('Plus, Minus')
    expect(spokenKeys('1 … 5, 7, 8')).toBe('1 to 5, 7, 8')
    expect(spokenKeys('1, 2')).toBe('1, 2')
    expect(spokenKeys('mod+,')).toBe('Command-Comma')
    // Every row of the table reads as words: no bare glyph a screen reader could skip.
    for (const b of KEYMAP) {
      const said = spokenKeys(b.keys)
      expect(said, b.id).toMatch(/^[A-Za-z0-9][A-Za-z0-9 ,-]*$/)
    }
  })
})
