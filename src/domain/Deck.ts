import { Schema } from "effect"
import { CardIconFromFile, IconArtFromFile } from "./Icon.ts"
import { flag, integer, lenient, records, text } from "./lenient.ts"

export const Paper = Schema.Literals(["A4", "Letter"])
export type Paper = typeof Paper.Type

/** The limits that the assets of all games share */
export const MAX_WRITE_IN_FIELDS = 3
export const MAX_TRACK_OPTIONS = 4
export const TRACK_MAX = { fallback: 5, min: 1, max: 8 }

/** What a new or old deck file gets if a setting is missing. */
export interface DeckDefaults {
  readonly name: string
  readonly backWord: string
  readonly backIcon: string
  readonly backs: boolean
}

/** The settings that all decks have. */
export const settingFields = (defaults: DeckDefaults) => ({
  name: text(defaults.name),
  /** The word and the icon on the back of each card */
  backWord: text(defaults.backWord),
  backIcon: text(defaults.backIcon),
  backOwn: IconArtFromFile,
  paper: lenient(Paper, (input) => (input === "Letter" ? "Letter" : "A4")),
  /** Print the backs, with or without borders and cut marks */
  backs: flag(defaults.backs),
  backBorder: flag(true),
  credits: flag(true),
})

/** The settings of the decks that highlight move names. */
export const moveFields = {
  autoMoves: flag(true),
  /** The move names that the user added, separated by commas or new lines */
  moves: text(),
}

export const COPIES = { fallback: 1, min: 0, max: 99 }

/** The fields that all cards have. */
export const cardFields = {
  icon: CardIconFromFile,
  copies: integer(COPIES),
  /** The card started as a copy of an official card */
  official: flag(false),
}

export interface CardBase {
  readonly title: string
  readonly icon: Schema.Struct.Type<typeof cardFields>["icon"]
  readonly copies: number
  readonly official: boolean
}

export type DeckSettings = Schema.Struct.Type<ReturnType<typeof settingFields>>
export type MoveSettings = Schema.Struct.Type<typeof moveFields>

export interface DeckOf<Card extends CardBase> extends DeckSettings {
  readonly cards: ReadonlyArray<Card>
}

/** The library icons that the deck needs */
export const iconRefsOf = ({ cards, backOwn, backIcon }: DeckOf<CardBase>): ReadonlyArray<string> => [
  ...cards.filter((card) => !card.icon.art).map((card) => card.icon.ref),
  ...(backOwn ? [] : [backIcon]),
]

export const Ability = Schema.Struct({
  /** The ability is marked at the start */
  on: flag(false),
  text: text(),
})
export type Ability = typeof Ability.Type

export const emptyAbilities: ReadonlyArray<Ability> = [
  { on: true, text: "" },
  { on: false, text: "" },
  { on: false, text: "" },
]

export const abilities = records(Ability)
