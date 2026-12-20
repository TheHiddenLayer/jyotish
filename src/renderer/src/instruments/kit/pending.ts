/**
 * The words of a slow series that has not landed (R-R; IK.md §11), with no DOM or JSX, so a model or a spoken-list
 * builder under the node typecheck imports it; ui/PendingSeries re-exports it beside the held area it draws.
 */

/** The words the readout, the caption and the spoken list say for a series that has not landed. */
export function pendingText(label: string): string {
  return `${label}: computing`
}
