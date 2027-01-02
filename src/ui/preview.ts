import { type TemplateResult, html } from "lit-html"
import { type AppState, readActive } from "../app/State.ts"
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

/** Keeps the last result while the key is the same. The layout of a card needs many measurements. */
const keepLast = <A>() => {
  let lastKey: ReadonlyArray<unknown> = []
  let last: { readonly value: A } | undefined
  return (key: ReadonlyArray<unknown>, draw: () => A): A => {
    if (last && key.every((part, i) => part === lastKey[i])) return last.value
    lastKey = key
    last = { value: draw() }
    return last.value
  }
}

export const createPreviewer = (typography: TypographyShape) => {
  const keep = keepLast<Preview<ModeId>>()
  return (state: AppState): Preview<ModeId> => {
    const { deck, selected } = state.sessions[state.mode]
    return keep([state.mode, deck, selected, state.side, state.shapes, state.fontRevision], () =>
      drawPreview(state, state.mode, typography),
    )
  }
}

/** Draws an official card as it looks in the deck of the active mode. */
export type TemplatePreviewer = (state: AppState, template: number) => HTMLElement | undefined

export const createTemplatePreviewer = (typography: TypographyShape): TemplatePreviewer => {
  const keep = keepLast<HTMLElement | undefined>()
  return (state, index) => {
    const { deck } = state.sessions[state.mode]
    return keep([state.mode, deck, index, state.shapes, state.fontRevision], () =>
      readActive(state, (session, mode) => {
        const template = mode.templates[index]
        return template
          ? mode.render(template.card, session.deck, { typography, shapes: state.shapes }).element
          : undefined
      }),
    )
  }
}

/** Shows a drawn card at the enlargement of its mode. */
export const cardFrame = (id: ModeId, element: HTMLElement): TemplateResult => {
  const { size, zoom } = MODES[id]
  return html`<div class="frame" style="--card-width:${size.width}pt;--card-height:${size.height}pt;--zoom:${zoom}"><div class="zoom">${element}</div></div>`
}
