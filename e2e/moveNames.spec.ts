/**
 * The official card text marks each move name. These tests remove the markup, and compare the move names that the app
 * finds with the official card sheets.
 */
import ironswornCards from "../src/data/ironsworn.json" with { type: "json" }
import starforgedCards from "../src/data/starforged.json" with { type: "json" }
import sunderedIslesCards from "../src/data/sundered-isles.json" with { type: "json" }
import { chooseDeck, expect, test } from "./fixtures.ts"
import { type Pair, pairCards, printDeck } from "./official/deck.ts"
import { GAMES, type OfficialGame } from "./official/games.ts"
import type { Emphasis, PdfCard } from "./official/pdfCards.ts"

interface CardText {
  readonly preamble: string
  readonly abilities: ReadonlyArray<{ readonly on: boolean; readonly text: string }>
}

interface MoveTest {
  readonly cards: ReadonlyArray<CardText>
  readonly style: Emphasis
  readonly markup: RegExp
  /** The words that the app does not find, after the title of the card */
  readonly known: ReadonlyArray<string>
}

/**
 * The app finds a move name of one word only after a lower-case word, and it has only the move names of its own game.
 * Some official cards have another spelling, or the name of a move of another game.
 */
const MOVE_TESTS: Readonly<Partial<Record<OfficialGame["hash"], MoveTest>>> = {
  assets: {
    cards: ironswornCards,
    style: "italic",
    markup: /(?<!\*)\*(?!\*)([^*\n]+)\*(?!\*)/g,
    known: ["IMPROVISER: Check your Gear", "SKIRMISHER: Strike", "STORYWEAVER: or", "WATERBORN: Resupply"],
  },
  starforged: {
    cards: starforgedCards,
    style: "underline",
    markup: /_([^_\n]+)_/g,
    known: ["AUGMENTED: Repair", "EXPLORER: Hearten"],
  },
  "sundered-isles": {
    cards: sunderedIslesCards,
    style: "underline",
    markup: /_([^_\n]+)_/g,
    known: [
      "CUTTHROAT: End the Fight",
      "IMPROVED: Hearten",
      "IRONCLAD: Undertake a Journey",
      "NECROMANCER: Aid your Ally",
      "PEDDLER: Advance Your Relationship",
    ],
  },
}

const removeMarkup = (card: CardText, markup: RegExp): CardText => ({
  ...card,
  preamble: card.preamble.replaceAll(markup, "$1"),
  abilities: card.abilities.map((ability) => ({ ...ability, text: ability.text.replaceAll(markup, "$1") })),
})

/** The items of the first list that the second list does not have */
const subtract = (list: ReadonlyArray<string>, removed: ReadonlyArray<string>): ReadonlyArray<string> => {
  const rest = [...removed]
  return list.filter((item) => {
    const index = rest.indexOf(item)
    if (index !== -1) rest.splice(index, 1)
    return index === -1
  })
}

test.use({ trace: "off" })

for (const game of GAMES) {
  const moveTest = MOVE_TESTS[game.hash]
  if (!moveTest) continue // the Delve cards have no moves
  const { cards, style, markup, known } = moveTest

  test(`${game.hash}: the app finds the move names`, async ({ page }) => {
    test.setTimeout(60_000)
    const plain = cards.map((card) => removeMarkup(card, markup))
    await page.goto(`/#${game.hash}`)
    await chooseDeck(page, JSON.stringify({ ...game.emptyDeck, backs: false, cards: plain }))
    await expect(page.locator("#deck .row")).toHaveCount(game.cardCount)

    const pairs = pairCards(game, await printDeck(page, game))
    expect(pairs).toHaveLength(game.cardCount)
    const compare = (first: PdfCard, second: PdfCard) =>
      subtract(first.emphasis[style], second.emphasis[style]).join(" ")
    const list = (words: (pair: Pair) => string) =>
      pairs
        .filter((pair) => words(pair))
        .map((pair) => `${pair.official.lines[1]?.text}: ${words(pair)}`)
        .toSorted()
    expect(list(({ official, printed }) => compare(printed, official))).toEqual([])
    expect(list(({ official, printed }) => compare(official, printed))).toEqual(known)
  })
}
