/**
 * The order the status bar's items give way when the bar is narrower than all of them (StatusBar `useFit`; DOM-free,
 * so test/ui/statusOrder.test.ts reads it).
 *
 * First what the chart header says again on the screen, and only while it says it there: the ayanāṃśa while its chip
 * draws its value and is wholly on the screen (a `bare` or stacked identity row keeps the chip's name and gives its
 * value to the tooltip), and the profile while the calculation chip shows its name (in full or its one word) and is
 * wholly on the screen (ChartHeader `onRestated`). From the `lean` row on the chip is its sliders icon (INT-R q2: at
 * 150 % "Default calculation" was then on no part of the screen), and in a short window the header scrolls with the
 * content, out of sight (INT-R q3: scrolled, the bar still let the profile and the ayanāṃśa go first). Then the
 * settings that are only here: the single settings (nodes, house systems, the daśā year), then the vault and save
 * state, then the versions, the bar's provenance (what every value was computed with; Help and the `+n` list say them
 * too). Last, what is always on the screen (U1 §1.3: in the header's chip or in this bar) when the header does not say
 * it: the ayanāṃśa's value, which every sidereal longitude rests on, then the profile, which sums every setting up
 * (default or custom). Both outlast the versions: in the narrowest bar (200 % of a 1280 px window, 640 CSS px) the
 * profile, the ayanāṃśa and the versions do not fit together, and with the versions last a `bare` row (INT-R q1: the
 * saved chart's chip `Raman`, no value) or a header scrolled away left the ayanāṃśa's value on no part of the screen
 * while the bar drew the vault state and the versions. The profile goes last, as it outlasted all but the versions
 * before: the save state gives way before it (INT-R q3: the sample chart's "Vault encrypted · sample chart, not saved"
 * at 200 % left it no room).
 */
export const STATUS_ITEMS = ['profile', 'ayanamsa', 'nodes', 'houses', 'dasha', 'store', 'versions'] as const
export type StatusItem = (typeof STATUS_ITEMS)[number]

/** What the chart header says on the screen of the status bar's items (both false when no chart header shows). */
export interface Restated {
  profile: boolean
  ayanamsa: boolean
}

/** The items only the status bar says, in the order they give way. */
const OWN_ORDER: readonly StatusItem[] = ['nodes', 'houses', 'dasha', 'store', 'versions']
/** What is always on the screen, in the header's chip or in the bar, in the order it gives way when only the bar says it. */
const KEPT: readonly StatusItem[] = ['ayanamsa', 'profile']

export function dropOrder(restated: Restated): StatusItem[] {
  const said = (k: StatusItem): boolean => (k === 'profile' || k === 'ayanamsa') && restated[k]
  // what the header says, in the bar's own left-to-right order (the profile first), then the bar's own items, then
  // what only the bar says of what is always on the screen
  return [...STATUS_ITEMS.filter(said), ...OWN_ORDER, ...KEPT.filter((k) => !said(k))]
}
