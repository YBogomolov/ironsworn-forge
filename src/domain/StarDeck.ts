import { Schema } from "effect"
import {
  type DeckDefaults,
  MAX_TRACK_OPTIONS,
  MAX_WRITE_IN_FIELDS,
  TRACK_MAX,
  abilities,
  cardFields,
  emptyAbilities,
  moveFields,
  settingFields,
} from "./Deck.ts"
import { libraryIcon } from "./Icon.ts"
import { lenient, records, text, texts, toInteger, toList, toRecord, toText } from "./lenient.ts"

/** The two games that share the Starforged card format. The name is also the "game" field of a deck file. */
export const StarGame = Schema.Literals(["starforged", "sundered-isles"])
export type StarGame = typeof StarGame.Type
export const isStarGame = Schema.is(StarGame)

export const NumberTrack = Schema.Struct({
  kind: Schema.Literal("numbers"),
  max: Schema.Int,
  /** The number of grey boxes, for values that a later ability unlocks */
  spare: Schema.Int,
  conditions: Schema.Array(Schema.String),
})
export const OptionTrack = Schema.Struct({
  kind: Schema.Literal("options"),
  options: Schema.Array(Schema.String),
})
export const StarTrack = Schema.NullOr(Schema.Union([NumberTrack, OptionTrack]))
export type StarTrack = typeof StarTrack.Type

export const MAX_CONDITIONS = 2

const toTrack = (input: unknown): StarTrack => {
  const track = toRecord(input)
  if (track["kind"] === "options") {
    return {
      kind: "options",
      options: toList(track["options"], (option) => toText(option), MAX_TRACK_OPTIONS),
    }
  }
  if (track["kind"] !== "numbers") return null
  const max = toInteger(track["max"], TRACK_MAX)
  return {
    kind: "numbers",
    max,
    spare: toInteger(track["spare"], { fallback: 0, min: 0, max }),
    conditions: toList(track["conditions"], (condition) => toText(condition), MAX_CONDITIONS),
  }
}

/** The colour sets of the asset types */
export const TintName = Schema.Literals(["command", "module", "support", "path", "companion", "deed"])
export type TintName = typeof TintName.Type
export const isTintName = Schema.is(TintName)

/** An empty string selects the colour from the asset type. A "#rrggbb" value is a colour of the user. */
export const isOwnColour = (colour: string): boolean => /^#[0-9a-f]{6}$/i.test(colour)

export const Ink = Schema.Literals(["outline", "dark", "white"])
export type Ink = typeof Ink.Type
export const isInk = Schema.is(Ink)

/** The game of the official text of a card. Each game has its own license. It is empty if the text is not official. */
export const StarSource = Schema.Literals(["", ...StarGame.literals])

export const StarCard = Schema.Struct({
  type: text("Path"),
  title: text("New asset"),
  fields: texts(MAX_WRITE_IN_FIELDS),
  preamble: text(),
  abilities,
  track: lenient(StarTrack, toTrack),
  colour: lenient(Schema.String, (input) => {
    const colour = toText(input)
    return isTintName(colour) || isOwnColour(colour) ? colour : ""
  }),
  ink: lenient(Ink, (input) => (isInk(input) ? input : "outline")),
  source: lenient(StarSource, (input) => (isStarGame(input) ? input : "")),
  ...cardFields,
})
export type StarCard = typeof StarCard.Type

export const blankStarCard = (): StarCard => ({
  type: "Path",
  title: "New asset",
  fields: [],
  preamble: "",
  abilities: emptyAbilities,
  track: null,
  colour: "",
  ink: "outline",
  source: "",
  icon: libraryIcon(),
  official: false,
})

export const starDeck = (game: StarGame, defaults: DeckDefaults) =>
  Schema.Struct({
    game: lenient(StarGame, () => game),
    ...settingFields(defaults),
    ...moveFields,
    cards: records(StarCard),
  })
export type StarDeck = ReturnType<typeof starDeck>["Type"]
