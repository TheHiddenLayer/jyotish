/**
 * A small document for mounting the kit's components with React's client renderer in the kit's unit tests (this test
 * project has no DOM library). It holds what react-dom's client and the kit touch: elements in the HTML and SVG
 * namespaces, text nodes, attributes, inline style, children, `querySelector(All)` for simple selectors (a tag, `*`,
 * `[attr]`, `[attr="v"]`, `.class`, compounds of them and comma lists), and a mutation log, so a test can say which
 * nodes a render wrote. Layout is not modelled: `getBoundingClientRect` reads an element's `width` and `height`
 * attributes, `getClientRects` has a box only for an element in the document that a test gave one (`box`; else none,
 * as for an element not rendered), and a `<text>`'s advance is the test measure the kit lays out with.
 *
 * `installDom()` puts `window`, `document`, `requestAnimationFrame` (queued: `frame()` runs one), `requestIdleCallback`
 * (queued: `idle()` runs them), `performance` (a clock the test moves), `getComputedStyle` and `ResizeObserver` (none
 * fire) on globalThis; `uninstall` restores them. Timers are the test's (vitest's fake timers where a test needs them).
 * `click(el)` dispatches a click at an element to every click listener from it up to the document (React's root
 * listeners among them), so a test presses a button as a user does.
 */
import { testTextWidth } from '../../../../../src/renderer/src/model/layout'

export const SVG_NS = 'http://www.w3.org/2000/svg'
const HTML_NS = 'http://www.w3.org/1999/xhtml'

/** One write to the document: the node written and what was written. */
export interface Mutation {
  node: FakeNode
  kind: 'child' | 'attr' | 'text' | 'style'
}

let log: Mutation[] = []
const record = (node: FakeNode, kind: Mutation['kind']): void => {
  log.push({ node, kind })
}

class Listeners {
  private map = new Map<string, Set<unknown>>()
  add(type: string, l: unknown): void {
    if (!this.map.has(type)) this.map.set(type, new Set())
    this.map.get(type)!.add(l)
  }
  remove(type: string, l: unknown): void {
    this.map.get(type)?.delete(l)
  }
  of(type: string): unknown[] {
    return [...(this.map.get(type) ?? [])]
  }
}

export class FakeNode {
  parentNode: FakeNode | null = null
  childNodes: FakeNode[] = []
  readonly listeners = new Listeners()
  constructor(
    readonly nodeType: number,
    readonly nodeName: string,
    public ownerDocument: FakeDocument | null,
  ) {}
  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null
  }
  get lastChild(): FakeNode | null {
    return this.childNodes[this.childNodes.length - 1] ?? null
  }
  get nextSibling(): FakeNode | null {
    const p = this.parentNode
    return p ? (p.childNodes[p.childNodes.indexOf(this) + 1] ?? null) : null
  }
  get previousSibling(): FakeNode | null {
    const p = this.parentNode
    return p ? (p.childNodes[p.childNodes.indexOf(this) - 1] ?? null) : null
  }
  get parentElement(): FakeElement | null {
    return this.parentNode instanceof FakeElement ? this.parentNode : null
  }
  /** The element children. */
  get children(): FakeElement[] {
    return this.childNodes.filter((c): c is FakeElement => c instanceof FakeElement)
  }
  get isConnected(): boolean {
    return this.parentNode ? this.parentNode.isConnected : this instanceof FakeDocument
  }
  get textContent(): string {
    return this.childNodes.map((c) => c.textContent).join('')
  }
  set textContent(v: string) {
    for (const c of this.childNodes) c.parentNode = null
    this.childNodes = v === '' ? [] : [this.doc().createTextNode(v)]
    for (const c of this.childNodes) c.parentNode = this
    record(this, 'child')
  }
  protected doc(): FakeDocument {
    return this.ownerDocument ?? (this as unknown as FakeDocument)
  }
  appendChild<T extends FakeNode>(c: T): T {
    return this.insertBefore(c, null)
  }
  insertBefore<T extends FakeNode>(c: T, ref: FakeNode | null): T {
    if (c.parentNode) c.parentNode.removeChild(c)
    const i = ref ? this.childNodes.indexOf(ref) : -1
    if (i < 0) this.childNodes.push(c)
    else this.childNodes.splice(i, 0, c)
    c.parentNode = this
    record(this, 'child')
    return c
  }
  removeChild<T extends FakeNode>(c: T): T {
    const i = this.childNodes.indexOf(c)
    if (i < 0) throw new Error('removeChild: not a child')
    this.childNodes.splice(i, 1)
    c.parentNode = null
    record(this, 'child')
    return c
  }
  replaceChildren(...cs: FakeNode[]): void {
    for (const c of this.childNodes) c.parentNode = null
    this.childNodes = []
    for (const c of cs) {
      if (c.parentNode) c.parentNode.removeChild(c)
      this.childNodes.push(c)
      c.parentNode = this
    }
    record(this, 'child')
  }
  contains(n: FakeNode | null): boolean {
    for (let x = n; x; x = x.parentNode) if (x === this) return true
    return false
  }
  addEventListener(type: string, l: unknown): void {
    this.listeners.add(type, l)
  }
  removeEventListener(type: string, l: unknown): void {
    this.listeners.remove(type, l)
  }
  /** Every element under this node, in document order. */
  descendants(): FakeElement[] {
    const out: FakeElement[] = []
    const walk = (n: FakeNode): void => {
      for (const c of n.childNodes)
        if (c instanceof FakeElement) {
          out.push(c)
          walk(c)
        }
    }
    walk(this)
    return out
  }
  querySelectorAll(sel: string): FakeElement[] {
    const alts = sel.split(',').map((s) => parseCompound(s.trim()))
    return this.descendants().filter((e) => alts.some((m) => m(e)))
  }
  querySelector(sel: string): FakeElement | null {
    return this.querySelectorAll(sel)[0] ?? null
  }
}

/** A compound selector without combinators: `tag`, `*`, `.class`, `[attr]`, `[attr="v"]`, in any combination. */
function parseCompound(s: string): (e: FakeElement) => boolean {
  const tests: ((e: FakeElement) => boolean)[] = []
  const re = /^(\*|[a-zA-Z][\w-]*)|\.([\w-]+)|\[([\w:-]+)(?:="([^"]*)")?\]/g
  let m: RegExpExecArray | null
  let at = 0
  while ((m = re.exec(s)) !== null) {
    if (m.index !== at) break
    at = re.lastIndex
    const [, tag, cls, attr, val] = m
    if (tag && tag !== '*') tests.push((e) => e.localName === tag)
    else if (cls) tests.push((e) => (e.getAttribute('class') ?? '').split(/\s+/).includes(cls))
    else if (attr) tests.push((e) => e.hasAttribute(attr) && (val === undefined || e.getAttribute(attr) === val))
  }
  if (at !== s.length) throw new Error(`fakeDom: unsupported selector ${s}`)
  return (e) => tests.every((t) => t(e))
}

export class FakeText extends FakeNode {
  constructor(
    private value: string,
    doc: FakeDocument,
  ) {
    super(3, '#text', doc)
  }
  get nodeValue(): string {
    return this.value
  }
  set nodeValue(v: string) {
    this.value = v
    record(this, 'text')
  }
  get data(): string {
    return this.value
  }
  set data(v: string) {
    this.nodeValue = v
  }
  override get textContent(): string {
    return this.value
  }
  override set textContent(v: string) {
    this.nodeValue = v
  }
}

/** Inline style: longhands set by name or `setProperty`, read back as `cssText`. */
function makeStyle(owner: FakeElement): Record<string, unknown> {
  const props = new Map<string, string>()
  const kebab = (k: string): string => (k.startsWith('--') ? k : k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`))
  const api = {
    setProperty(k: string, v: string): void {
      if (v === '' || v === null) props.delete(kebab(k))
      else props.set(kebab(k), String(v))
      owner.syncStyle(props)
    },
    removeProperty(k: string): void {
      props.delete(kebab(k))
      owner.syncStyle(props)
    },
    getPropertyValue(k: string): string {
      return props.get(kebab(k)) ?? ''
    },
    get cssText(): string {
      return [...props].map(([k, v]) => `${k}:${v}`).join(';')
    },
    set cssText(v: string) {
      props.clear()
      for (const d of v.split(';')) {
        const i = d.indexOf(':')
        if (i > 0) props.set(d.slice(0, i).trim(), d.slice(i + 1).trim())
      }
      owner.syncStyle(props)
    },
  }
  return new Proxy(api as Record<string, unknown>, {
    get: (t, k) => (typeof k === 'string' && !(k in t) ? (props.get(kebab(k)) ?? '') : t[k as string]),
    set: (t, k, v) => {
      if (typeof k !== 'string') return false
      if (k === 'cssText') t.cssText = v
      else api.setProperty(k, String(v ?? ''))
      return true
    },
  })
}

export class FakeElement extends FakeNode {
  readonly attrs = new Map<string, string>()
  readonly style: Record<string, unknown>
  readonly localName: string
  /** Set by a test: the box this element reports (default from its width and height attributes). */
  box: { x: number; y: number; width: number; height: number } | null = null
  /** Set by a test: the width of the element's content and of its box (equal by default: nothing overflows). */
  scrollWidth = 0
  clientWidth = 0
  /** Set by a test: the height of the element's content and of its box (equal by default: nothing overflows). */
  scrollHeight = 0
  clientHeight = 0
  constructor(
    readonly namespaceURI: string,
    tag: string,
    doc: FakeDocument,
  ) {
    super(1, namespaceURI === HTML_NS ? tag.toUpperCase() : tag, doc)
    this.localName = tag
    this.style = makeStyle(this)
  }
  get tagName(): string {
    return this.nodeName
  }
  syncStyle(props: Map<string, string>): void {
    const css = [...props].map(([k, v]) => `${k}:${v}`).join(';')
    if (css) this.attrs.set('style', css)
    else this.attrs.delete('style')
    record(this, 'style')
  }
  setAttribute(k: string, v: unknown): void {
    this.attrs.set(k, String(v))
    record(this, 'attr')
  }
  setAttributeNS(_ns: string | null, k: string, v: unknown): void {
    this.setAttribute(k, v)
  }
  getAttribute(k: string): string | null {
    return this.attrs.get(k) ?? null
  }
  hasAttribute(k: string): boolean {
    return this.attrs.has(k)
  }
  /** The attributes' names in the order written (the DOM's: an update's new attribute after the mount's). */
  getAttributeNames(): string[] {
    return [...this.attrs.keys()]
  }
  removeAttribute(k: string): void {
    if (this.attrs.delete(k)) record(this, 'attr')
  }
  removeAttributeNS(_ns: string | null, k: string): void {
    this.removeAttribute(k)
  }
  get id(): string {
    return this.getAttribute('id') ?? ''
  }
  get className(): string {
    return this.getAttribute('class') ?? ''
  }
  set className(v: string) {
    this.setAttribute('class', v)
  }
  /** The class list, read only (`contains`). */
  get classList(): { contains: (c: string) => boolean } {
    const names = this.className.split(/\s+/)
    return { contains: (c) => names.includes(c) }
  }
  get dataset(): Record<string, string> {
    const out: Record<string, string> = {}
    for (const [k, v] of this.attrs) if (k.startsWith('data-')) out[k.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = v
    return out
  }
  getBoundingClientRect(): { x: number; y: number; width: number; height: number; left: number; top: number; right: number; bottom: number } {
    const b = this.box ?? { x: Number(this.getAttribute('x') ?? 0), y: Number(this.getAttribute('y') ?? 0), width: Number(this.getAttribute('width') ?? 0), height: Number(this.getAttribute('height') ?? 0) }
    return { ...b, left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height }
  }
  /** The element's boxes: its `box` while it is in the document, else none (an element with no box is not rendered). */
  getClientRects(): { x: number; y: number; width: number; height: number }[] {
    return this.box !== null && this.isConnected ? [this.box] : []
  }
  /** A `<text>`'s advance: the test measure of its drawn characters (a `<title>` child is not drawn) at its inline font size. */
  getComputedTextLength(): number {
    const drawn = this.childNodes.map((c) => (c instanceof FakeElement && c.localName === 'title' ? '' : c.textContent)).join('')
    return testTextWidth(drawn, parseFloat(String(this.style.fontSize)) || 10, 400)
  }
  focus(): void {
    this.doc().activeElement = this
  }
  blur(): void {
    if (this.doc().activeElement === this) this.doc().activeElement = this.doc().body
  }
  /** The element as markup: tag, attributes in the order written, children (the serialisation tests compare). */
  get outerHTML(): string {
    const attrs = [...this.attrs].map(([k, v]) => ` ${k}="${v.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"`).join('')
    const inner = this.childNodes.map((c) => (c instanceof FakeElement ? c.outerHTML : c.textContent.replace(/&/g, '&amp;').replace(/</g, '&lt;'))).join('')
    return `<${this.localName}${attrs}>${inner}</${this.localName}>`
  }
}

export class FakeDocument extends FakeNode {
  readonly documentElement: FakeElement
  readonly head: FakeElement
  readonly body: FakeElement
  activeElement: FakeElement | null = null
  defaultView: unknown = null
  constructor() {
    super(9, '#document', null)
    this.documentElement = this.createElement('html')
    this.head = this.createElement('head')
    this.body = this.createElement('body')
    this.appendChild(this.documentElement)
    this.documentElement.appendChild(this.head)
    this.documentElement.appendChild(this.body)
    this.activeElement = this.body
  }
  createElement(tag: string): FakeElement {
    return new FakeElement(HTML_NS, tag.toLowerCase(), this)
  }
  createElementNS(ns: string, tag: string): FakeElement {
    return new FakeElement(ns, tag, this)
  }
  createTextNode(v: string): FakeText {
    return new FakeText(v, this)
  }
  createComment(v: string): FakeText {
    return new FakeText(v, this)
  }
  /** A range over a node's contents; a text node's boxes are its element's (layout is not modelled: a test boxes the element). */
  createRange(): { selectNodeContents: (n: FakeNode) => void; getClientRects: () => { x: number; y: number; width: number; height: number }[] } {
    let node: FakeNode | null = null
    return {
      selectNodeContents: (n) => {
        node = n
      },
      getClientRects: () => (node instanceof FakeElement ? node : (node?.parentElement ?? null))?.getClientRects() ?? [],
    }
  }
}

export interface Dom {
  document: FakeDocument
  /** A div in the body to render into. */
  container: FakeElement
  /** Moves the clock by ms. */
  advance: (ms: number) => void
  /** Runs the animation frames queued now (not those they queue), at the clock's time; returns how many ran. */
  frame: () => number
  /** Animation frames queued. */
  framesQueued: () => number
  /** Runs the idle callbacks queued now; returns how many ran. */
  idle: () => number
  /** Idle callbacks queued. */
  idleQueued: () => number
  /** The writes since the last `takeMutations`, then clears them. */
  takeMutations: () => Mutation[]
  /** The computed style a test gives each element (default: tabular figures, 10 px, overflow visible, no custom properties). */
  styleOf: (fn: (e: FakeElement) => Record<string, string>) => void
  /** A primary-button click at `el`, given to every click listener from it up to the document. */
  click: (el: FakeElement) => void
  uninstall: () => void
}

const GLOBALS = ['window', 'document', 'navigator', 'requestAnimationFrame', 'cancelAnimationFrame', 'getComputedStyle', 'ResizeObserver', 'HTMLIFrameElement', 'HTMLElement', 'Element', 'Node', 'IS_REACT_ACT_ENVIRONMENT', 'performance', 'requestIdleCallback', 'cancelIdleCallback'] as const

/** Installs the document and its clock on globalThis. */
export function installDom(): Dom {
  const g = globalThis as unknown as Record<string, unknown>
  const saved = new Map(GLOBALS.map((k) => [k, Object.getOwnPropertyDescriptor(g, k)]))
  const document = new FakeDocument()
  const container = document.createElement('div')
  document.body.appendChild(container)
  let now = 1000
  let nextId = 1
  const frames = new Map<number, (t: number) => void>()
  const idles = new Map<number, () => void>()
  let style: (e: FakeElement) => Record<string, string> = () => ({})
  const win: Record<string, unknown> = {
    document,
    navigator: { userAgent: 'fakeDom', clipboard: { writeText: () => Promise.resolve() } },
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    setTimeout,
    clearTimeout,
    HTMLIFrameElement: class HTMLIFrameElement {},
    location: { href: 'about:blank' },
  }
  win.window = win
  document.defaultView = win
  const def = (k: string, v: unknown): void => {
    Object.defineProperty(g, k, { value: v, configurable: true, writable: true })
  }
  def('window', win)
  def('document', document)
  def('navigator', win.navigator)
  def('HTMLIFrameElement', win.HTMLIFrameElement)
  def('HTMLElement', FakeElement)
  def('Element', FakeElement)
  def('Node', FakeNode)
  def('IS_REACT_ACT_ENVIRONMENT', true)
  def('performance', { now: () => now, mark: () => undefined })
  def('requestAnimationFrame', (cb: (t: number) => void) => {
    const id = nextId++
    frames.set(id, cb)
    return id
  })
  def('cancelAnimationFrame', (id: number) => frames.delete(id))
  def('requestIdleCallback', (cb: () => void) => {
    const id = nextId++
    idles.set(id, cb)
    return id
  })
  def('cancelIdleCallback', (id: number) => idles.delete(id))
  def('getComputedStyle', (e: FakeElement) => {
    const s = { fontVariantNumeric: 'tabular-nums', fontSize: String(e.style.fontSize || '10px'), overflowX: 'visible', overflowY: 'visible', textOverflow: 'clip', ...style(e) }
    return { ...s, getPropertyValue: (k: string) => (s as Record<string, string>)[k] ?? '' }
  })
  def(
    'ResizeObserver',
    class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
  )
  for (const k of ['requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'getComputedStyle', 'ResizeObserver', 'performance']) win[k] = g[k]
  log = []
  return {
    document,
    container,
    advance: (ms) => {
      now += ms
    },
    frame: () => {
      const run = [...frames]
      frames.clear()
      for (const [, cb] of run) cb(now)
      return run.length
    },
    framesQueued: () => frames.size,
    idle: () => {
      const run = [...idles]
      idles.clear()
      for (const [, cb] of run) cb()
      return run.length
    },
    idleQueued: () => idles.size,
    takeMutations: () => {
      const out = log
      log = []
      return out
    },
    styleOf: (fn) => {
      style = fn
    },
    click: (el) => {
      let stopped = false
      const ev = {
        type: 'click',
        target: el,
        srcElement: el,
        bubbles: true,
        cancelable: true,
        defaultPrevented: false,
        isTrusted: true,
        timeStamp: now,
        button: 0,
        buttons: 0,
        detail: 1,
        preventDefault() {
          ev.defaultPrevented = true
        },
        stopPropagation() {
          stopped = true
        },
      }
      for (let n: FakeNode | null = el; n && !stopped; n = n.parentNode) for (const l of n.listeners.of('click')) (l as (e: typeof ev) => void)(ev)
    },
    uninstall: () => {
      for (const [k, d] of saved) {
        if (d) Object.defineProperty(g, k, d)
        else delete g[k]
      }
    },
  }
}
