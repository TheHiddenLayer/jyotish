/**
 * One device pixel in CSS px on the root (`--dpx`), the unit base.css snaps the varies mark's dotted tile to (tokens.css
 * declares it; INT-R residue f2). DOM-free: AppShell passes the window's scale, its media queries and the root, so the
 * tracking is unit-tested without a document (test/ui/shell.test.ts).
 */

/** What `trackDevicePixel` reads and writes: the window's scale and media queries, and the root's style. */
export interface DevicePixelHost {
  readonly ratio: () => number
  readonly matchMedia: (query: string) => { addEventListener(type: 'change', fn: () => void): void; removeEventListener(type: 'change', fn: () => void): void }
  readonly root: { readonly style: { setProperty(name: string, value: string): void } }
}

/**
 * Keeps `--dpx` on the root at one device pixel in CSS px (1 / devicePixelRatio). The ratio changes with the View
 * menu's zoom (⌘+ and ⌘− step the zoom level by 0.5: 109.5 %, 120 %, … of the display's scale) and when the window
 * moves to a display of another scale; each change is caught by a resolution query for the ratio then current,
 * re-armed at the new one. Returns the function that stops it.
 */
export function trackDevicePixel(host: DevicePixelHost): () => void {
  let mq: ReturnType<DevicePixelHost['matchMedia']> | null = null
  const set = (): void => {
    const r = host.ratio()
    host.root.style.setProperty('--dpx', `${1 / r}px`)
    mq?.removeEventListener('change', set)
    mq = host.matchMedia(`(resolution: ${r}dppx)`)
    mq.addEventListener('change', set)
  }
  set()
  return () => mq?.removeEventListener('change', set)
}
