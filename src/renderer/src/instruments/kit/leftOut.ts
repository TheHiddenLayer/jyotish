/**
 * The note of what a drawing left out for want of room (SCOPE C21, C64; docs/spec/redesign/IK.md §6), with no DOM: one
 * lead for every instrument, and one fit ladder whose last rung, `+N`, stays drawn whatever else gives way, so the note
 * is never invisible. A host joins the rungs to its own caption as it lays its note out.
 */
import { fitLadder } from './fit'

/** The lead of the words for what the drawing left out (SCOPE C21), as every instrument writes it. */
export const LEFT_LEAD = 'Not drawn for want of room'

/** What the drawing left out, in words (`Not drawn for want of room: Ketu; Rāhu`): the note's title; null for none. */
export function leftOutText(left: readonly string[]): string | null {
  return left.length ? `${LEFT_LEAD}: ${left.join('; ')}` : null
}

/**
 * The note's rungs for what was left out, widest first: the words, `N not drawn for want of room`, `N not drawn`, and
 * the compact `+N` (C64); `num` writes the figures in the display's numerals. None for nothing left out.
 */
export function leftOutRungs(left: readonly string[], num: (s: string) => string): string[] {
  const words = leftOutText(left)
  if (words === null) return []
  const n = num(String(left.length))
  return [num(words), `${n} not drawn for want of room`, `${n} not drawn`, `+${n}`]
}

/**
 * The rung of `rungs` (a ladder that ends in `+N`, `leftOutRungs`) the note draws in `room` px: the first that fits,
 * else the last, `+N`, which is never dropped (C64); -1 only for no rungs.
 */
export function leftOutAt(rungs: readonly string[], room: number, width: (text: string) => number): number {
  const i = fitLadder(rungs, room, width)
  return i < 0 ? rungs.length - 1 : i
}
