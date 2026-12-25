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
}

const withCards = <K extends ModeId>(deck: DeckIn<K>, cards: ReadonlyArray<CardOf<K>>): DeckIn<K> => ({
  ...deck,
  cards,
})

const ensureCard = <K extends ModeId>(mode: Mode<K>, deck: DeckIn<K>): DeckIn<K> =>
  deck.cards.length > 0 ? deck : withCards(deck, [mode.blank()])

export const start = <K extends ModeId>(mode: Mode<K>, deck: DeckIn<K>): Session<K> => {
  const first = ensureCard(mode, deck)
  return { deck: first, selected: 0, history: History.start(first) }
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

/** Adds a card after the selected card, and selects it. */
export const insert = <K extends ModeId>(session: Session<K>, card: CardOf<K>): Session<K> => {
  const index = session.selected + 1
  return {
    ...session,
    deck: withCards(session.deck, session.deck.cards.toSpliced(index, 0, card)),
    selected: index,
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
  }
}

/** Removes the selected card. An empty deck gets a new blank card. */
export const removeSelected = <K extends ModeId>(mode: Mode<K>, session: Session<K>): Session<K> => ({
  ...session,
  deck: ensureCard(mode, withCards(session.deck, session.deck.cards.toSpliced(session.selected, 1))),
  selected: Math.max(0, session.selected - 1),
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

/** Undo is -1 and redo is 1. */
export const travel = <K extends ModeId>(session: Session<K>, steps: -1 | 1): Session<K> => {
  const committed = commit(session)
  const [history, deck] = History.move(committed.history, steps) ?? [committed.history, committed.deck]
  return { deck, history, selected: Math.min(session.selected, deck.cards.length - 1) }
}
