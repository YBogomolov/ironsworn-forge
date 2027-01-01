import { Effect } from "effect"
import { html, render } from "lit-html"
import { iconRefsOf } from "../domain/Deck.ts"
import { creditsOf } from "../domain/credits.ts"
import { Typography } from "../render/Typography.ts"
import { type PrintedCard, drawSheets, pageRule } from "../render/sheets.ts"
import { Editor } from "./Editor.ts"
import { type CardRange, info, readRange } from "./State.ts"

const container = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>("#sheets")
  if (!element) throw new TypeError("The page has no print container")
  return element
}

/** Draws the sheets of the active deck into the print container. Gives the number of cards. */
const fillSheets = Effect.fnUntraced(function* (range: CardRange) {
  const editor = yield* Editor
  const typography = yield* Typography
  const state = yield* editor.state
  return readRange(state, range, (deck, mode) => {
    const context = { typography, shapes: state.shapes }
    const cards = deck.cards.flatMap((card): ReadonlyArray<PrintedCard> => {
      const printed = {
        front: () => mode.render(card, deck, context).element,
        back: () => mode.renderBack(card, deck, context),
      }
      return Array.from({ length: card.copies }, () => printed)
    })
    const pages = drawSheets(cards, {
      id: mode.id,
      paper: deck.paper,
      card: mode.size,
      layout: mode.sheet,
      backs: deck.backs,
      backBorder: deck.backBorder,
      credits: deck.credits ? creditsOf(deck, mode.credits) : "",
    })
    render(html`<style>${pageRule(deck.paper)}</style>${pages}`, container())
    return cards.length
  })
})

export const clearSheets = Effect.sync(() => render(html``, container()))

/** Fills the sheets also if the user prints from the menu of the browser. */
export const prepareSheets = Effect.suspend(() =>
  container().querySelector(".sheet") ? Effect.void : Effect.asVoid(fillSheets("all")),
)

export const printDeck = Effect.fn("printDeck")(function* (range: CardRange) {
  const editor = yield* Editor
  yield* editor.commit
  const failed = yield* editor.loadIcons
  const used = readRange(yield* editor.state, range, iconRefsOf)
  const missing = failed.filter((ref) => used.includes(ref))
  if (
    missing.length > 0 &&
    !window.confirm(`These icons did not load: ${missing.join(", ")}. Print without them?`)
  ) {
    return
  }
  if ((yield* fillSheets(range)) === 0) {
    yield* editor.notify(info("No cards to print. Set the number of copies."))
    return
  }
  const name = readRange(yield* editor.state, range, (_deck, _mode, rangeName) => rangeName)
  // The browser suggests the title of the page as the name of the PDF file.
  yield* Effect.acquireUseRelease(
    Effect.sync(() => {
      const { title } = document
      document.title = name
      return title
    }),
    () => Effect.sync(() => window.print()),
    (title) =>
      Effect.sync(() => {
        document.title = title
      }),
  )
})
