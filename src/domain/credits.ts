import { BUILT_IN_ICONS } from "./builtInIcons.ts"
import type { DeckSettings, CardBase } from "./Deck.ts"
import { authorName, authorOf } from "./Icon.ts"

/** The credits for the cards of the deck. The licences of the icons and of the official text need them. */
export const creditsOf = (
  deck: Pick<DeckSettings, "backs" | "backOwn" | "backIcon"> & { readonly cards: ReadonlyArray<CardBase> },
  texts: { readonly official: string; readonly layout: string },
): string => {
  const refs = deck.cards.filter((card) => !card.icon.art).map((card) => card.icon.ref)
  if (deck.backs && !deck.backOwn) refs.push(deck.backIcon)
  const authors = [...new Set(refs.filter((ref) => !BUILT_IN_ICONS.has(ref)).map(authorOf))]
    .filter(Boolean)
    .map(authorName)
  const icons =
    authors.length > 0 ? `Icons made by ${authors.join(", ")}, from game-icons.net, CC BY 3.0.` : ""
  const text = deck.cards.some((card) => card.official) ? texts.official : texts.layout
  return [icons, text].filter(Boolean).join(" ")
}
