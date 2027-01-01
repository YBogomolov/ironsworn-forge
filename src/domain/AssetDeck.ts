import { Schema } from "effect"
import { SWORD } from "./builtInIcons.ts"
import {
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

export const NumberTrack = Schema.Struct({
  kind: Schema.Literal("numbers"),
  /** The highest value. The boxes above it get a slash. */
  max: Schema.Int,
  cells: Schema.Int,
})
export const OptionTrack = Schema.Struct({
  kind: Schema.Literal("options"),
  options: Schema.Array(Schema.String),
})
export const AssetTrack = Schema.NullOr(Schema.Union([NumberTrack, OptionTrack]))
export type AssetTrack = typeof AssetTrack.Type

export const TRACK_CELLS = { min: 2, max: 9 }

const toTrack = (input: unknown): AssetTrack => {
  const track = toRecord(input)
  if (track["kind"] === "options") {
    return {
      kind: "options",
      options: toList(track["options"], (option) => toText(option), MAX_TRACK_OPTIONS),
    }
  }
  if (track["kind"] !== "numbers") return null
  const max = toInteger(track["max"], TRACK_MAX)
  return { kind: "numbers", max, cells: toInteger(track["cells"], { fallback: max + 1, ...TRACK_CELLS }) }
}

export const AssetCard = Schema.Struct({
  type: text("Combat Talent"),
  title: text("New asset"),
  /** Labels of the write-in lines below the title */
  fields: texts(MAX_WRITE_IN_FIELDS),
  preamble: text(),
  abilities,
  track: lenient(AssetTrack, toTrack),
  ...cardFields,
})
export type AssetCard = typeof AssetCard.Type

export const blankAsset = (): AssetCard => ({
  type: "Combat Talent",
  title: "New asset",
  fields: [],
  preamble: "",
  abilities: emptyAbilities,
  track: null,
  icon: libraryIcon(),
  copies: 1,
  official: false,
})

export const AssetDeck = Schema.Struct({
  ...settingFields({ name: "Ironsworn", backWord: "Ironsworn", backIcon: SWORD, backs: true }),
  ...moveFields,
  cards: records(AssetCard),
})
export type AssetDeck = typeof AssetDeck.Type
