/** The changes of one deck, as pure functions. */
import * as History from "../domain/History.ts"
import { clamp } from "../domain/lenient.ts"
import type { CardOf, DeckIn, Mode, ModeId } from "../modes/Mode.ts"

export interface Session<K extends ModeId> {
  /** The deck always has a minimum of one card. */
  readonly deck: DeckIn<K>
  /** The index of the selected card */
  readonly selected: number
  readonly history: History.History<DeckIn<K>>
  /** The indexes of the cards that the user chose to print or save. They are not part of the deck. */
  readonly chosen: ReadonlySet<number>
}

const withCards = <K extends ModeId>(deck: DeckIn<K>, cards: ReadonlyArray<CardOf<K>>): DeckIn<K> => ({
  ...deck,
  cards,
})

const ensureCard = <K extends ModeId>(mode: Mode<K>, deck: DeckIn<K>): DeckIn<K> =>
  deck.cards.length > 0 ? deck : withCards(deck, [mode.blank()])

export const start = <K extends ModeId>(mode: Mode<K>, deck: DeckIn<K>): Session<K> => {
  const first = ensureCard(mode, deck)
  return { deck: first, selected: 0, history: History.start(first), chosen: new Set() }
}

export const selectedCard = <K extends ModeId>(mode: Mode<K>, { deck, selected }: Session<K>): CardOf<K> =>
  deck.cards[selected] ?? mode.blank()

export const replaceDeck = <K extends ModeId>(session: Session<K>, deck: DeckIn<K>): Session<K> => ({
  ...session,
  deck,
})

export const select = <K extends ModeId>(session: Session<K>, index: number): Session<K> => ({
  ...session,
  selected: clamp(index, 0, session.deck.cards.length - 1),
})

export const updateCardAt = <K extends ModeId>(
  session: Session<K>,
  index: number,
  update: (card: CardOf<K>) => CardOf<K>,
): Session<K> => {
  const card = session.deck.cards[index]
  return card === undefined
    ? session
    : { ...session, deck: withCards(session.deck, session.deck.cards.with(index, update(card))) }
}

/** Moves the choice to the new indexes. `move` gives undefined for a card that is not in the deck any more. */
const moveChosen = (
  chosen: ReadonlySet<number>,
  move: (index: number) => number | undefined,
): ReadonlySet<number> => new Set([...chosen].map(move).filter((index) => index !== undefined))

export const choose = <K extends ModeId>(
  session: Session<K>,
  index: number,
  isChosen: boolean,
): Session<K> => {
  const others = [...session.chosen].filter((other) => other !== index)
  return { ...session, chosen: new Set(isChosen ? [...others, index] : others) }
}

export const chooseAll = <K extends ModeId>(session: Session<K>, isChosen: boolean): Session<K> => ({
  ...session,
  chosen: new Set(isChosen ? session.deck.cards.keys() : []),
})

/** The deck with only the chosen cards */
export const chosenDeck = <K extends ModeId>({ deck, chosen }: Session<K>): DeckIn<K> =>
  withCards(
    deck,
    deck.cards.filter((_, index) => chosen.has(index)),
  )

/** Adds a card after the selected card, and selects it. */
export const insert = <K extends ModeId>(session: Session<K>, card: CardOf<K>): Session<K> => {
  const index = session.selected + 1
  return {
    ...session,
    deck: withCards(session.deck, session.deck.cards.toSpliced(index, 0, card)),
    selected: index,
    chosen: moveChosen(session.chosen, (i) => (i < index ? i : i + 1)),
  }
}

export const moveSelected = <K extends ModeId>(session: Session<K>, steps: -1 | 1): Session<K> => {
  const { cards } = session.deck
  const target = session.selected + steps
  const [card, other] = [cards[session.selected], cards[target]]
  if (card === undefined || other === undefined) return session
  return {
    ...session,
    deck: withCards(session.deck, cards.with(target, card).with(session.selected, other)),
    selected: target,
    chosen: moveChosen(session.chosen, (i) => {
      if (i === target) return session.selected
      return i === session.selected ? target : i
    }),
  }
}

/** Removes the selected card. An empty deck gets a new blank card. */
export const removeSelected = <K extends ModeId>(mode: Mode<K>, session: Session<K>): Session<K> => ({
  ...session,
  deck: ensureCard(mode, withCards(session.deck, session.deck.cards.toSpliced(session.selected, 1))),
  selected: Math.max(0, session.selected - 1),
  chosen: moveChosen(session.chosen, (i) => {
    if (i === session.selected) return undefined
    return i < session.selected ? i : i - 1
  }),
})

/** Adds the cards of another deck at the end, and selects the first of them. */
export const append = <K extends ModeId>(
  mode: Mode<K>,
  session: Session<K>,
  added: DeckIn<K>,
): Session<K> => {
  const cards = [...session.deck.cards, ...added.cards]
  return {
    ...session,
    deck: withCards(mode.mergeSettings(session.deck, added), cards),
    selected: session.deck.cards.length,
  }
}

export const commit = <K extends ModeId>(session: Session<K>): Session<K> => ({
  ...session,
  history: History.record(session.history, session.deck),
})

/** Finds the card of `before` in `after`. A card that only has other text is at the same index. */
const followCard =
  (before: ReadonlyArray<unknown>, after: ReadonlyArray<unknown>) =>
  (index: number): number | undefined => {
    if (after[index] === before[index]) return index
    const found = after.indexOf(before[index])
    if (found !== -1) return found
    return before.length === after.length ? index : undefined
  }

/** Undo is -1 and redo is 1. */
export const travel = <K extends ModeId>(session: Session<K>, steps: -1 | 1): Session<K> => {
  const committed = commit(session)
  const [history, deck] = History.move(committed.history, steps) ?? [committed.history, committed.deck]
  return {
    deck,
    history,
    selected: Math.min(session.selected, deck.cards.length - 1),
    chosen: moveChosen(session.chosen, followCard(session.deck.cards, deck.cards)),
  }
}
