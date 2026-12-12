/**
 * The keyboard table (src/renderer/src/shell/keymap.ts; plan-redesign §5, DESIGN §6, D29): no chord is bound twice in a
 * scope; with `display.ui.singleKeyShortcuts = false` every plain-letter and digit shortcut is inert while chords with
 * ⌘ / ⌥ / Ctrl and Esc still work; nothing single-key fires while typing; a pending `v` sequence takes the digits (view
 * switching by digit is suspended) and ends on Return, a third digit or any other key; and `chordOf` reads letters and
 * digits by physical key.
 */
import { describe, expect, it } from 'vitest'
import { ariaKeys, bindingFor, chordOf, findDuplicates, isSingleKey, KEYMAP, keyCaps, resolveKey, spokenChord, spokenKeys, type KeyBinding, type KeyEventLike, type KeyState } from '../../src/renderer/src/shell/keymap'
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
    expect(singles.map((b) => b.keys).sort()).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '?', 'd', 's', 'v'].sort())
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
    // The minus key is `-` in the table and one glyph on every cap, U+2212 (the zoom row and the chart's jump row).
    expect(keyCaps('-')).toEqual([{ text: '−', name: 'Minus' }])
    expect(KEYMAP.filter((b) => b.keys.includes('−')).map((b) => b.id)).toEqual([])
    const minusCaps = KEYMAP.flatMap((b) => b.keys.split(/[\s,]+/).filter((k) => k === '-').flatMap((k) => keyCaps(k).map((c) => ('text' in c ? c.text : ''))))
    expect(minusCaps).toEqual(['−', '−'])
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
