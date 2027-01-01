import { BUILT_IN_ICONS } from "./builtInIcons.ts"
import type { DeckSettings, CardBase } from "./Deck.ts"
import { authorName, authorOf } from "./Icon.ts"

export interface GameCredits {
  /** For the official text of the game. This text also covers the layout. */
  readonly official: string
  /** For the layout only, if the deck has no official text of the game */
  readonly layout: string
}

export interface CreditTexts<Card> extends GameCredits {
  /** A second game, if the cards can have its text or its layout */
  readonly other?: GameCredits & {
    readonly hasText: (card: Card) => boolean
    readonly hasLayout: (card: Card) => boolean
  }
}

const selectCredit = ({ official, layout }: GameCredits, hasText: boolean, hasLayout: boolean): string => {
  if (hasText) return official
  return hasLayout ? layout : ""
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
  const { cards } = deck
  const { other } = texts
  const officialCards = cards.filter((card) => card.official)
  const own = selectCredit(
    texts,
    officialCards.some((card) => !other?.hasText(card)),
    !other || cards.some((card) => !other.hasLayout(card)),
  )
  const second = other
    ? selectCredit(other, officialCards.some(other.hasText), cards.some(other.hasLayout))
    : ""
  return [icons, own, second].filter(Boolean).join(" ")
}
