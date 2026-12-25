import type { AppState } from "../app/State.ts"
import { selectedCard } from "../app/Session.ts"
import type { FitOf, ModeId } from "../modes/Mode.ts"
import { MODES } from "../modes/registry.ts"
import type { RenderContext } from "../render/RenderedCard.ts"
import type { TypographyShape } from "../render/Typography.ts"

export interface Preview<K extends ModeId> {
  readonly element: HTMLElement
  readonly fit: FitOf<K>
  readonly fits: boolean
  readonly message: string
}

/** Draws the selected card for the editor. */
const drawPreview = <K extends ModeId>(state: AppState, id: K, typography: TypographyShape): Preview<K> => {
  const mode = MODES[id]
  const session = state.sessions[id]
  const card = selectedCard(mode, session)
  const context: RenderContext = { typography, shapes: state.shapes }
  const front = mode.render(card, session.deck, context)
  const isBack = state.side === "back"
  return {
    element: isBack ? mode.renderBack(card, session.deck, context) : front.element,
    fit: front.fit,
    fits: mode.fits(front.fit),
    message: isBack ? "This is the back of the card." : mode.describeFit(front.fit),
  }
}

/** Keeps the last preview while nothing that it shows changes. The layout of a card needs many measurements. */
export const createPreviewer = (typography: TypographyShape) => {
  let lastKey: ReadonlyArray<unknown> = []
  let last: Preview<ModeId> | undefined
  return (state: AppState): Preview<ModeId> => {
    const { deck, selected } = state.sessions[state.mode]
    const key = [state.mode, deck, selected, state.side, state.shapes, state.fontRevision]
    if (last && key.every((value, i) => value === lastKey[i])) return last
    lastKey = key
    last = drawPreview(state, state.mode, typography)
    return last
  }
}
