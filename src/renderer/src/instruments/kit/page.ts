/**
 * The page the kit's motion and keys read (docs/spec/redesign/IK.md §8, §11): its globals and the element methods,
 * typed by their shape. A browser `window` and DOM elements satisfy these shapes, and the modules that use them also
 * compile in the node program (tsconfig.node.json, which has no DOM library and takes test/**, so it reaches the kit
 * through the instruments' model tests). Each global is read when it is called, never kept: without a page (the node
 * tests) it is absent, and a test that installs a fake document is read as the page.
 */

/** An element whose computed style holds the motion tokens (a DOM element). */
export type StyleRoot = object

/** A node as the focus helpers compare it (a DOM `Node`). */
export interface PageNode {
  contains(other: PageNode | null): boolean
}

/** An element as the focus helpers read it (a DOM `Element`; `focus` on an HTML or SVG element). */
export interface PageElement extends PageNode {
  closest(selectors: string): { getAttribute(name: string): string | null } | null
  querySelector(selectors: string): PageElement | null
  focus?(): void
  readonly ownerDocument: { readonly body: unknown } | null
}

/** The page's globals the kit reads: absent without a page. */
export interface Page {
  readonly performance: { now(): number }
  readonly document?: { readonly documentElement: StyleRoot; readonly activeElement: PageElement | null }
  getComputedStyle?(el: StyleRoot): { getPropertyValue(name: string): string }
  requestAnimationFrame?(cb: () => void): number
  cancelAnimationFrame?(id: number): void
  requestIdleCallback?(cb: () => void, opts?: { timeout: number }): number
  cancelIdleCallback?(id: number): void
}

/** The page (the global object), read at each call. */
export const PAGE: Page = globalThis
