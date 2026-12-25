import { Equal } from "effect"

/** The undo history of one deck. */
export interface History<A> {
  readonly entries: ReadonlyArray<A>
  readonly position: number
}

const MAX_UNDO = 80

export const start = <A>(value: A): History<A> => ({ entries: [value], position: 0 })

/** Adds an entry and drops the entries that were undone. Does nothing if the value did not change. */
export const record = <A>(history: History<A>, value: A): History<A> => {
  if (Equal.equals(history.entries[history.position], value)) return history
  const first = Math.max(0, history.position + 1 - MAX_UNDO)
  const entries = [...history.entries.slice(first, history.position + 1), value]
  return { entries, position: entries.length - 1 }
}

export const canUndo = (history: History<unknown>): boolean => history.position > 0
export const canRedo = (history: History<unknown>): boolean => history.position < history.entries.length - 1

/** Moves through the history. Gives undefined if there is no entry in that direction. */
export const move = <A>(history: History<A>, steps: number): readonly [History<A>, A] | undefined => {
  const position = history.position + steps
  const entry = history.entries[position]
  return entry === undefined ? undefined : [{ ...history, position }, entry]
}
