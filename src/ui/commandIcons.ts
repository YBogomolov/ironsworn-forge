/** The icons of the commands in the header, drawn as lines on a square of 24 units. */
import { type TemplateResult, html } from "lit-html"

const PATHS = {
  /** An arrow that turns back to the left */
  undo: "M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
  /** An arrow that turns to the right */
  redo: "M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13",
  /** A page with a plus */
  newDeck: "M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9zM13 3v6h6M12 12v6M9 15h6",
  /** An open folder */
  open: "M3 18V6a2 2 0 0 1 2-2h4l2 3h7a2 2 0 0 1 2 2v2M3 18l3-7h16l-3 7a2 2 0 0 1-2 1H4a1 1 0 0 1-1-1z",
  /** A list with a plus at its end */
  append: "M4 6h16M4 11h16M4 16h7M17 14v7M13.5 17.5h7",
  /** A floppy disk */
  save: "M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 3v5h8V3M7 21v-7h10v7",
  /** A printer */
  print:
    "M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M7 14h10v7H7zM17 11h.01",
} as const

export type CommandIcon = keyof typeof PATHS

export const commandIcon = (name: CommandIcon): TemplateResult =>
  html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d=${PATHS[name]}/></svg>`
