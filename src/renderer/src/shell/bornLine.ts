/**
 * The Home row's Born cell (shell/Library `LibRow`): what its second line has room for. Measured by the caller's
 * `measure` (the app's measure.ts `measureText`; a test's rule), so the module needs no DOM.
 */

/**
 * The Born column in the table (library.css `.lrow`, DESIGN §893): 160 px, the widest line DESIGN §896 gives the row
 * (`Wed · UTC−10:00 · ±60 min`, 157.99 px at 11 px in the bundled Inter with its `.sep` dots, measured in the row by
 * e2e steps/shell.mjs; Devanagari numerals draw it narrower) and 2 px to spare, so no row of an IANA zone drops its
 * weekday. Library measures the cell it is drawn in (`bornW`).
 */
export const BORN_W = 160

/** The `.two` cell's second line (DESIGN §5 Home: 11 px). */
const META_FS = 11

/** A run's advance width (CSS px) at `f` px and `weight`, as measure.ts `measureText` gives it. */
export type RunMeasure = (text: string, f: number, weight?: 400 | 500 | 600) => number

/**
 * Whether the Born cell's second line, `Sun · UTC+05:30 · ±15 min` (DESIGN §896), keeps its weekday: the line as drawn
 * (11 px, the uncertainty 500, each `.sep` dot with 6 px each side) fits `width`. In the table it always does (the
 * column is as wide as the widest such line, `BORN_W`); this is the fallback for a cell narrower than the line: a
 * zoomed window, the narrow tiers' two-line rows, or an LMT offset (`LMT UTC+05:08:50`). There the weekday, which the
 * date already says, goes first (the line's title and a visually hidden word still say it), never the offset or the
 * uncertainty to an ellipsis, as `MoonLine` drops its word `Moon`.
 */
export function bornKeepsWeekday(wd: string, offset: string | null, acc: string | null, measure: RunMeasure, width = BORN_W): boolean {
  const runs = [measure(wd, META_FS), ...(offset !== null ? [measure(offset, META_FS)] : []), ...(acc !== null ? [measure(acc, META_FS, 500)] : [])]
  const sep = 12 + measure('·', META_FS)
  return runs.reduce((a, b) => a + b, 0) + sep * (runs.length - 1) <= width + 0.5
}
