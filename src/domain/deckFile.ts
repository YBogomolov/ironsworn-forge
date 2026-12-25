import { Predicate, Result, Schema } from "effect"
import { type StarGame, isStarGame } from "./StarDeck.ts"

export class DeckFileError extends Schema.TaggedError<DeckFileError, { readonly brand: unique symbol }>()(
  "DeckFileError",
  { message: Schema.String },
) {}

/** The card format of a deck file. "unknown" is a deck with no sign of its format, for example an empty one. */
export type DeckFormat = StarGame | "ironsworn" | "delve" | "unknown"

export interface DeckFile {
  readonly format: DeckFormat
  readonly cardCount: number
  readonly content: Readonly<Record<PropertyKey, unknown>>
}

const invalid = (message: string) => Result.fail(new DeckFileError({ message }))

const formatOf = (content: DeckFile["content"], cards: ReadonlyArray<unknown>): DeckFormat => {
  if (isStarGame(content["game"])) return content["game"]
  const hasList = (...names: ReadonlyArray<string>) =>
    cards.some((card) => Predicate.isObject(card) && names.some((name) => Array.isArray(card[name])))
  if (hasList("features", "dangers")) return "delve"
  return hasList("abilities") ? "ironsworn" : "unknown"
}

const parseJson = Schema.decodeUnknownResult(Schema.fromJsonString(Schema.Unknown))

export const parseDeckFile = (json: string): Result.Result<DeckFile, DeckFileError> => {
  const parsed = parseJson(json)
  if (Result.isFailure(parsed)) return invalid("The file is not valid JSON.")
  const content = parsed.success
  if (!Predicate.isObject(content)) return invalid("This file is not a deck.")
  const cards = content["cards"]
  if (!Array.isArray(cards)) return invalid("This file is not a deck.")
  return Result.succeed({ format: formatOf(content, cards), cardCount: cards.length, content })
}

/** Makes a file name from the name of the deck. */
export const deckFileName = (deckName: string): string =>
  `${deckName.replaceAll(/[^\p{L}\p{N} _-]/gu, "").trim() || "deck"}.json`
