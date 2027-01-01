import { BUILT_IN_ICONS } from "./builtInIcons.ts"
import type { DeckSettings, CardBase } from "./Deck.ts"
import { authorName, authorOf } from "./Icon.ts"

export interface CreditTexts<Card> {
  /** For the official text of the game. This text also names the layout. */
  readonly official: string
  /** For the layout only, if the deck has no official text of the game */
  readonly layout: string
  /** For a card with official text of another game */
  readonly borrowed?: (card: Card) => string | undefined
}

/** The credits for the cards of the deck. The licences of the icons and of the official text need them. */
export const creditsOf = <Card extends CardBase>(
  deck: Pick<DeckSettings, "backs" | "backOwn" | "backIcon"> & { readonly cards: ReadonlyArray<Card> },
  texts: CreditTexts<Card>,
): string => {
  const refs = deck.cards.filter((card) => !card.icon.art).map((card) => card.icon.ref)
  if (deck.backs && !deck.backOwn) refs.push(deck.backIcon)
  const authors = [...new Set(refs.filter((ref) => !BUILT_IN_ICONS.has(ref)).map(authorOf))]
    .filter(Boolean)
    .map(authorName)
  const icons =
    authors.length > 0 ? `Icons made by ${authors.join(", ")}, from game-icons.net, CC BY 3.0.` : ""
  const borrowed = deck.cards.map((card) => (card.official ? texts.borrowed?.(card) : undefined))
  const hasOwnText = deck.cards.some((card, i) => card.official && !borrowed[i])
  const text = hasOwnText ? texts.official : texts.layout
  return [...new Set([icons, text, ...borrowed])].filter(Boolean).join(" ")
}
