/**
 * What a status means for the work: its last choice is the done state, as the board's last column is.
 * Overdue and today are in `#/lib/today.ts`.
 */

/** The choice that means done: the last one, as the field orders them. */
export function lastChoice<T>(choices: readonly T[]): T | undefined {
  return choices[choices.length - 1]
}
