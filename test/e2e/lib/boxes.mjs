/**
 * What the window shows of an element (a page function, self-contained: `locator.evaluate(visibleBox)` or
 * `handle.evaluate(visibleBox)`), shared by the harness's shots (`ctx.shot`) and T-TRAD (`traditionManifest`): its box;
 * the region it may show in (`clip`: the viewport cut by each ancestor whose overflow clips, the main area's foot above
 * the time bar and status, a scrolled panel); and its visible box (`v`: its box cut to that region), each `{ top, left,
 * bottom, right }` in CSS px of the viewport.
 */
export function visibleBox(e) {
  const b = e.getBoundingClientRect()
  let clip = { top: 0, left: 0, bottom: innerHeight, right: innerWidth }
  for (let a = e.parentElement; a; a = a.parentElement) {
    const cs = getComputedStyle(a)
    if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue
    const c = a.getBoundingClientRect()
    clip = { top: Math.max(clip.top, c.top), left: Math.max(clip.left, c.left), bottom: Math.min(clip.bottom, c.bottom), right: Math.min(clip.right, c.right) }
  }
  const v = { top: Math.max(b.top, clip.top), left: Math.max(b.left, clip.left), bottom: Math.min(b.bottom, clip.bottom), right: Math.min(b.right, clip.right) }
  return { box: { top: b.top, left: b.left, bottom: b.bottom, right: b.right }, v, clip }
}

/**
 * The clip of a shot of several elements, from each one's `visibleBox` (`seen`): the box that holds the parts the
 * window shows of them (those with a shown part; null where none has one), `pad` px round it, cut to the region they
 * show in (the box that holds their `clip`s), in whole CSS px `{ x, y, width, height }`; and, in words, what of their
 * boxes is not in it (`cutWords`).
 */
export function shownUnion(seen, pad = 8) {
  const shown = seen.filter(({ v }) => v.right - v.left >= 1 && v.bottom - v.top >= 1)
  if (!shown.length) return null
  const hull = (bs) => ({ top: Math.min(...bs.map((q) => q.top)), left: Math.min(...bs.map((q) => q.left)), bottom: Math.max(...bs.map((q) => q.bottom)), right: Math.max(...bs.map((q) => q.right)) })
  const v = hull(shown.map((q) => q.v))
  const region = hull(shown.map((q) => q.clip))
  const x = Math.max(Math.ceil(region.left), Math.floor(v.left - pad))
  const y = Math.max(Math.ceil(region.top), Math.floor(v.top - pad))
  const r = Math.min(Math.floor(region.right), Math.ceil(v.right + pad))
  const b = Math.min(Math.floor(region.bottom), Math.ceil(v.bottom + pad))
  return { clip: { x, y, width: r - x, height: b - y }, cut: cutWords(hull(shown.map((q) => q.box)), v) }
}

/** The parts of `box` outside `shown` (each a box `{ top, left, bottom, right }`), in words for a shot's note: `12 px below`. */
export function cutWords(box, shown) {
  return [
    [shown.top - box.top, 'above'],
    [box.bottom - shown.bottom, 'below'],
    [shown.left - box.left, 'to the left'],
    [box.right - shown.right, 'to the right'],
  ]
    .filter(([px]) => px > 0.5)
    .map(([px, where]) => `${Math.round(px)} px ${where}`)
}
