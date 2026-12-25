import type { Effect } from "effect"
import type { TemplateResult } from "lit-html"
import type { EditorShape } from "../app/Editor.ts"
import type { AppState } from "../app/State.ts"
import type { CardOf, FitOf, ModeId } from "../modes/Mode.ts"

/** What each view needs: the state to draw, and a way to start the operations of the editor. */
export interface View {
  readonly state: AppState
  readonly editor: EditorShape
  /** Starts an operation from an event handler. */
  readonly run: (effect: Effect.Effect<unknown>) => void
}

export interface FormProps<K extends ModeId> {
  readonly card: CardOf<K>
  readonly fit: FitOf<K>
  /** For changes while the user types: many changes become one undo step. */
  readonly edit: (update: (card: CardOf<K>) => CardOf<K>) => void
  /** For a change that is one undo step. The element of the selector gets the focus. */
  readonly change: (update: (card: CardOf<K>) => CardOf<K>, focus?: string) => void
  readonly inform: (message: string) => void
}

export type Form<K extends ModeId> = (props: FormProps<K>) => TemplateResult
