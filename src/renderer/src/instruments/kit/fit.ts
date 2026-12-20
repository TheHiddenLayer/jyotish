/**
 * The fit ladder's rule (docs/spec/redesign/IK.md §5), apart from the measuring, and the Devanagari run's size: no DOM,
 * so a model that the node program typechecks (tsconfig.node.json has no DOM library) can import them. kit/measure.ts
 * gives the widths it compares.
 */

/**
 * The size of an HTML run under `[lang='sa-Deva']` relative to its text (base.css; an SVG text keeps its size): here,
 * with no DOM, so a model the node program typechecks sizes a Devanagari run as the kit measures it (kit/measure
 * re-exports it).
 */
export const DEVA_EM = 1.1

/**
 * The first option of a fit ladder that fits `room` (fractional px, no rounding: 99.6 px never fits 99.5), or -1 when
 * none does (the caller then drops the text; never an ellipsis).
 */
export function fitLadder(options: readonly string[], room: number, width: (text: string) => number): number {
  for (let i = 0; i < options.length; i++) if (width(options[i]!) <= room + 1e-9) return i
  return -1
}
