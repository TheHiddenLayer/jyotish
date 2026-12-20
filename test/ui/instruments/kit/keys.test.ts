/**
 * Instrument keys (INSTRUMENTS-PORT §4.9, §4.11; D29) and focus after a bus event (the closing pass's "focus"):
 * a plain key is inert while single-key shortcuts are off and runs (stopped, so the shell never sees it) while on;
 * ⌘, Ctrl and ⌥ always pass through; the arrows, Home and End rove one Tab stop; and after a bus event the kit restores
 * focus only when it was inside that instrument before the event and fell to `<body>` (the prototype re-focused the
 * last hit whenever the focus was on `<body>`, taking it from wherever the user had left it).
 */
import { beforeAll, describe, expect, it } from 'vitest'

// keys.ts reads document.activeElement and Element (the DOM library, which this test project does not type): imported
// at run time; its API and a minimal element tree are typed here.
interface KeyEvent {
  key: string
  metaKey: boolean
  ctrlKey: boolean
  altKey: boolean
  defaultPrevented?: boolean
  preventDefault: () => void
  stopPropagation: () => void
}
interface FocusMark {
  inside: boolean
  key: string | null
}
interface KeysApi {
  isPlainKey: (key: string) => boolean
  handleInstrumentKey: (e: KeyEvent, bindings: readonly { keys: readonly string[]; gated?: boolean; run: () => void }[], singleKeys: boolean) => boolean
  roveKey: (e: KeyEvent, current: number, count: number) => number | null
  rovingTabIndex: (i: number, current: number) => 0 | -1
  markFocus: (root: FakeEl | null, active?: FakeEl | null) => FocusMark
  restoreFocus: (root: FakeEl | null, mark: FocusMark, active?: FakeEl | null) => FakeEl | null
}
let K: KeysApi
beforeAll(async () => {
  K = (await import(/* @vite-ignore */ '../../../../src/renderer/src/instruments/kit/keys' + '.ts')) as KeysApi
})

function ev(key: string, mods: Partial<Pick<KeyEvent, 'metaKey' | 'ctrlKey' | 'altKey'>> = {}): KeyEvent & { stopped: boolean } {
  const e = {
    key,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    ...mods,
    stopped: false,
    preventDefault: () => undefined,
    stopPropagation: () => {
      e.stopped = true
    },
  }
  return e
}

/** A minimal element tree: what markFocus and restoreFocus read (contains, closest, querySelector, focus). */
class FakeDoc {
  body: FakeEl
  active: FakeEl
  constructor() {
    this.body = new FakeEl(this, {})
    this.active = this.body
  }
}
class FakeEl {
  parent: FakeEl | null = null
  readonly children: FakeEl[] = []
  constructor(
    readonly ownerDocument: FakeDoc,
    readonly attrs: Record<string, string>,
  ) {}
  add(attrs: Record<string, string>): FakeEl {
    const c = new FakeEl(this.ownerDocument, attrs)
    c.parent = this
    this.children.push(c)
    return c
  }
  remove(): void {
    if (!this.parent) return
    this.parent.children.splice(this.parent.children.indexOf(this), 1)
    this.parent = null
    if (this.ownerDocument.active === this) this.ownerDocument.active = this.ownerDocument.body
  }
  contains(n: FakeEl | null): boolean {
    for (let x = n; x; x = x.parent) if (x === this) return true
    return false
  }
  getAttribute(n: string): string | null {
    return this.attrs[n] ?? null
  }
  /** `[name]` and `[name="value"]` (with \" and \\ escapes), the selectors keys.ts writes. */
  private matches(sel: string): boolean {
    const m = /^\[([\w-]+)(?:="((?:[^"\\]|\\.)*)")?\]$/.exec(sel)
    if (!m) throw new Error(`unsupported selector ${sel}`)
    const v = this.attrs[m[1]!]
    return m[2] === undefined ? v !== undefined : v === m[2].replace(/\\(.)/g, '$1')
  }
  closest(sel: string): FakeEl | null {
    return this.matches(sel) ? this : (this.parent?.closest(sel) ?? null)
  }
  querySelector(sel: string): FakeEl | null {
    for (const c of this.children) {
      if (c.matches(sel)) return c
      const d = c.querySelector(sel)
      if (d) return d
    }
    return null
  }
  focus(): void {
    this.ownerDocument.active = this
  }
}

describe('element keys (D29)', () => {
  it('a plain key is inert while single keys are off, and runs (stopped) while on', () => {
    let n = 0
    const b = [{ keys: ['n', 'N'], run: () => n++ }]
    const off = ev('n')
    expect(K.handleInstrumentKey(off, b, false)).toBe(false)
    expect(off.stopped).toBe(false)
    const on = ev('n')
    expect(K.handleInstrumentKey(on, b, true)).toBe(true)
    expect(on.stopped).toBe(true)
    expect(n).toBe(1)
  })

  it('a named key is not gated unless its binding says so; a gated one is', () => {
    let n = 0
    expect(K.handleInstrumentKey(ev('Enter'), [{ keys: ['Enter'], run: () => n++ }], false)).toBe(true)
    expect(K.handleInstrumentKey(ev('Enter'), [{ keys: ['Enter'], gated: true, run: () => n++ }], false)).toBe(false)
    expect(K.handleInstrumentKey(ev('['), [{ keys: ['['], gated: false, run: () => n++ }], false)).toBe(true)
    expect(n).toBe(2)
    expect(K.isPlainKey('n')).toBe(true)
    expect(K.isPlainKey('ArrowLeft')).toBe(false)
  })

  it('⌘, Ctrl and ⌥ pass through to the shell; an unbound key is not handled', () => {
    const b = [{ keys: ['n'], run: () => undefined }]
    for (const mods of [{ metaKey: true }, { ctrlKey: true }, { altKey: true }]) {
      const e = ev('n', mods)
      expect(K.handleInstrumentKey(e, b, true)).toBe(false)
      expect(e.stopped).toBe(false)
    }
    expect(K.handleInstrumentKey(ev('x'), b, true)).toBe(false)
  })

  it('a key an element inside already handled (defaultPrevented) is left to it: no binding runs and the event goes on', () => {
    let n = 0
    const b = [{ keys: ['Escape'], run: () => n++ }]
    // the chart cleared its own selection with this Escape: the instrument's Escape must not run as well
    const used = ev('Escape')
    used.defaultPrevented = true
    expect(K.handleInstrumentKey(used, b, true)).toBe(false)
    expect(used.stopped).toBe(false)
    expect(n).toBe(0)
    const fresh = ev('Escape')
    fresh.defaultPrevented = false
    expect(K.handleInstrumentKey(fresh, b, true)).toBe(true)
    expect(fresh.stopped).toBe(true)
    expect(n).toBe(1)
  })

  it('the arrows, Home and End rove one Tab stop; other keys and modified arrows do not', () => {
    expect(K.roveKey(ev('ArrowRight'), 4, 5)).toBe(0)
    expect(K.roveKey(ev('ArrowLeft'), 0, 5)).toBe(4)
    expect(K.roveKey(ev('Home'), 3, 5)).toBe(0)
    expect(K.roveKey(ev('End'), 0, 5)).toBe(4)
    expect(K.roveKey(ev('a'), 0, 5)).toBeNull()
    expect(K.roveKey(ev('ArrowRight', { metaKey: true }), 0, 5)).toBeNull()
    expect(K.roveKey(ev('ArrowRight'), 0, 0)).toBeNull()
    expect([0, 1, 2].map((i) => K.rovingTabIndex(i, 1))).toEqual([-1, 0, -1])
  })
})

describe('focus after a bus event', () => {
  function instrument(): { doc: FakeDoc; root: FakeEl; items: FakeEl[]; other: FakeEl } {
    const doc = new FakeDoc()
    const root = doc.body.add({ 'data-inst': 'demo' })
    const items = ['Su', 'Mo', 'Ju "x"'].map((k, i) => root.add({ 'data-key': k, tabindex: i === 1 ? '0' : '-1' }))
    const other = doc.body.add({ id: 'search' })
    return { doc, root, items, other }
  }

  it('focus inside, lost to <body> by the re-render: restored to the item with the same data-key', () => {
    const { doc, root, items } = instrument()
    items[2]!.focus()
    const mark = K.markFocus(root, doc.active)
    expect(mark).toEqual({ inside: true, key: 'Ju "x"' })
    // the re-render replaces the item: focus falls to <body>
    items[2]!.remove()
    const again = root.add({ 'data-key': 'Ju "x"', tabindex: '-1' })
    expect(doc.active).toBe(doc.body)
    expect(K.restoreFocus(root, mark, doc.active)).toBe(again)
    expect(doc.active).toBe(again)
  })

  it('an item that is gone: focus goes to the roving item', () => {
    const { doc, root, items } = instrument()
    items[0]!.focus()
    const mark = K.markFocus(root, doc.active)
    items[0]!.remove()
    expect(K.restoreFocus(root, mark, doc.active)).toBe(items[1])
  })

  it('focus that was on <body> before the event is never taken', () => {
    const { doc, root } = instrument()
    const mark = K.markFocus(root, doc.active)
    expect(mark).toEqual({ inside: false, key: null })
    expect(K.restoreFocus(root, mark, doc.active)).toBeNull()
    expect(doc.active).toBe(doc.body)
  })

  it('focus elsewhere before the event, or moved to another control since, is never taken', () => {
    const { doc, root, items, other } = instrument()
    other.focus()
    expect(K.restoreFocus(root, K.markFocus(root, doc.active), doc.active)).toBeNull()
    expect(doc.active).toBe(other)
    items[1]!.focus()
    const mark = K.markFocus(root, doc.active)
    other.focus()
    expect(K.restoreFocus(root, mark, doc.active)).toBeNull()
    expect(doc.active).toBe(other)
  })

  it('focus still on its item (not lost) is left alone', () => {
    const { doc, root, items } = instrument()
    items[1]!.focus()
    const mark = K.markFocus(root, doc.active)
    expect(K.restoreFocus(root, mark, doc.active)).toBeNull()
    expect(doc.active).toBe(items[1])
  })
})
