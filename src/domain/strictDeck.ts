/**
 * The strict format of the deck files that the app saves. The schemas that read a file accept all input, so they say
 * nothing about the correct values. This module takes the types and the limits from them, and adds the descriptions.
 * The page does not use this module. "npm run schema" makes "schema/deck.schema.json" from it.
 */
import { Schema } from "effect"
import * as Asset from "./AssetDeck.ts"
import {
  Ability,
  MAX_TRACK_OPTIONS,
  MAX_WRITE_IN_FIELDS,
  TRACK_MAX,
  cardFields,
  moveFields,
  settingFields,
} from "./Deck.ts"
import * as Delve from "./DelveDeck.ts"
import { CardIconFields, ICON_POSITION, ICON_ROTATION, ICON_SCALE, IconArt, IconStyle } from "./Icon.ts"
import * as Star from "./StarDeck.ts"

/** One schema for each field of `Fields`. A new field without a description is a compiler error. */
type Described<Fields> = { readonly [Key in keyof Fields]: Schema.Top }

const between = ({ min, max }: { readonly min: number; readonly max: number }) =>
  Schema.isBetween({ minimum: min, maximum: max })

const texts = (max: number, description: string) =>
  Schema.Array(Schema.String).check(Schema.isMaxLength(max)).annotate({ description })

/** JSON Schema gets only the patterns with the flag "u". */
const IconReference = Schema.String.check(Schema.isPattern(/^([a-z0-9-]+\/[a-z0-9-]+)?$/u))
const ImageData = Schema.String.check(Schema.isPattern(/^data:image\//u))

const pictureFields = {
  data: ImageData.annotate({ description: "The recolored picture, as a data URL" }),
  fit: IconArt.fields.fit.annotate({
    description: "Center x, center y and scale of the light pixels in a box of 512 units",
  }),
}
/** The app saves the source and its style together. */
const sourceFields = {
  src: Schema.String.annotate({ description: "The source of the picture: SVG markup or a data URL" }),
  style: IconStyle.annotate({ description: "How the app recolors the source" }),
}

const { art: _, ...placement } = CardIconFields.fields
const CardIcon = Schema.Struct({
  ...({
    ref: IconReference.annotate({
      description: 'An icon of game-icons.net as "author/name", or an empty text for no icon',
    }),
    scale: placement.scale
      .check(between(ICON_SCALE))
      .annotate({ description: "Size in percent of the disc" }),
    x: placement.x
      .check(between(ICON_POSITION))
      .annotate({ description: "Move to the right, in percent of the disc diameter" }),
    y: placement.y
      .check(between(ICON_POSITION))
      .annotate({ description: "Move down, in percent of the disc diameter" }),
    rot: placement.rot.check(between(ICON_ROTATION)).annotate({ description: "Rotation in degrees" }),
    flip: placement.flip.annotate({ description: "Mirror the icon" }),
  } satisfies Described<typeof placement>),
  data: Schema.optionalKey(pictureFields.data),
  fit: Schema.optionalKey(pictureFields.fit),
  src: Schema.optionalKey(sourceFields.src),
  style: Schema.optionalKey(sourceFields.style),
}).annotate({
  identifier: "CardIcon",
  description: 'The icon of a card. An own picture in "data" replaces "ref".',
})

const BackPicture = Schema.Struct({
  ...pictureFields,
  src: Schema.optionalKey(sourceFields.src),
  style: Schema.optionalKey(sourceFields.style),
}).annotate({ identifier: "BackPicture" })

const settings = settingFields({ name: "", backWord: "", backIcon: "", backs: true })
const strictSettings = {
  name: settings.name.to.annotate({ description: "The name of the deck" }),
  backWord: settings.backWord.to.annotate({ description: "The word on the back of each card" }),
  backIcon: IconReference.annotate({ description: 'The icon on the back of each card, as "author/name"' }),
  backOwn: Schema.NullOr(BackPicture).annotate({ description: 'An own picture, which replaces "backIcon"' }),
  paper: settings.paper.to.annotate({ description: "The paper size" }),
  backs: settings.backs.to.annotate({ description: "Print the backs of the cards" }),
  backBorder: settings.backBorder.to.annotate({ description: "Print borders and cut marks on the backs" }),
  credits: settings.credits.to.annotate({ description: "Print the credits on each sheet" }),
} satisfies Described<typeof settings>

const strictMoves = {
  autoMoves: moveFields.autoMoves.to.annotate({ description: "Highlight the names of the official moves" }),
  moves: moveFields.moves.to.annotate({
    description: "More move names to highlight, separated by commas or new lines",
  }),
} satisfies Described<typeof moveFields>

const strictCard = {
  icon: CardIcon,
  official: cardFields.official.to.annotate({
    description: "The card started as a copy of an official card",
  }),
} satisfies Described<typeof cardFields>

const StrictAbility = Schema.Struct({
  on: Ability.fields.on.to.annotate({ description: "The ability is marked at the start" }),
  text: Ability.fields.text.to.annotate({ description: "The text, with the markup of the game" }),
} satisfies Described<typeof Ability.fields>).annotate({ identifier: "Ability" })

/** The fields that the assets of all games have */
const strictAsset = {
  title: Asset.AssetCard.fields.title.to.annotate({ description: "The name of the asset" }),
  fields: texts(MAX_WRITE_IN_FIELDS, "Labels of the write-in lines below the title"),
  preamble: Asset.AssetCard.fields.preamble.to.annotate({ description: "The text above the abilities" }),
  abilities: Schema.Array(StrictAbility).annotate({
    description: "The abilities. The official cards have three.",
  }),
  ...strictCard,
}
const trackMax = Schema.Int.check(between(TRACK_MAX))
const optionTrackFields = {
  kind: Asset.OptionTrack.fields.kind.annotate({ description: "A row of words" }),
  options: texts(MAX_TRACK_OPTIONS, "The words, from left to right"),
} satisfies Described<typeof Asset.OptionTrack.fields> & Described<typeof Star.OptionTrack.fields>
const OptionTrack = Schema.Struct(optionTrackFields).annotate({ identifier: "OptionTrack" })

const AssetNumberTrack = Schema.Struct({
  kind: Asset.NumberTrack.fields.kind.annotate({ description: "A row of numbers from 0" }),
  max: trackMax.annotate({ description: "The highest value. The boxes above it get a slash." }),
  cells: Asset.NumberTrack.fields.cells
    .check(between(Asset.TRACK_CELLS))
    .annotate({ description: 'The number of boxes. The usual number is "max" + 1.' }),
} satisfies Described<typeof Asset.NumberTrack.fields>).annotate({ identifier: "AssetNumberTrack" })

const StrictAssetCard = Schema.Struct({
  type: Asset.AssetCard.fields.type.to.annotate({
    description: "The type of the asset, for example Combat Talent, Companion, Path or Ritual",
  }),
  ...strictAsset,
  track: Schema.NullOr(Schema.Union([AssetNumberTrack, OptionTrack])).annotate({
    description: "The track at the bottom of the card, or null",
  }),
} satisfies Described<typeof Asset.AssetCard.fields>).annotate({ identifier: "IronswornCard" })

const StarNumberTrack = Schema.Struct({
  kind: Star.NumberTrack.fields.kind.annotate({ description: "A row of numbers from 0" }),
  max: trackMax.annotate({ description: "The highest value" }),
  spare: Star.NumberTrack.fields.spare.check(between({ min: 0, max: TRACK_MAX.max })).annotate({
    description:
      'The number of gray boxes, for the highest values. A later ability unlocks them. It is not more than "max".',
  }),
  conditions: texts(Star.MAX_CONDITIONS, "Labels of the check boxes, for example Battered"),
} satisfies Described<typeof Star.NumberTrack.fields>).annotate({ identifier: "StarNumberTrack" })

const OwnColour = Schema.String.check(Schema.isPattern(/^#[0-9a-fA-F]{6}$/u))
const StrictStarCard = Schema.Struct({
  type: Star.StarCard.fields.type.to.annotate({
    description: "The type of the asset, for example Module, Path, Companion or Deed. It selects the color.",
  }),
  ...strictAsset,
  track: Schema.NullOr(Schema.Union([StarNumberTrack, OptionTrack])).annotate({
    description: "The track at the bottom of the card, or null",
  }),
  colour: Schema.Union([Schema.Literal(""), Star.TintName, OwnColour]).annotate({
    description: 'A color set, an own color as "#rrggbb", or an empty text for the color of the type',
  }),
  ink: Star.StarCard.fields.ink.to.annotate({
    description: "How the icon is drawn: white with an outline, dark, or white",
  }),
  design: Star.StarCard.fields.design.to.annotate({
    description: "The game whose design the card has, or an empty text for the design of the deck",
  }),
  source: Star.StarCard.fields.source.to.annotate({
    description: 'The game of the official text, if "official" is true. It selects the credits.',
  }),
} satisfies Described<typeof Star.StarCard.fields>).annotate({ identifier: "StarforgedCard" })

const StrictRow = Schema.Struct({
  r: Delve.Row.fields.r.annotate({ description: 'The roll range, for example "21-43"' }),
  t: Delve.Row.fields.t.annotate({ description: "The text of the row" }),
} satisfies Described<typeof Delve.Row.fields>).annotate({ identifier: "DelveRow" })

const delve = Delve.DelveCardFields.fields
const StrictDelveCard = Schema.Struct({
  kind: delve.kind.annotate({ description: "A Delve site joins one theme and one domain" }),
  label: delve.label.to.annotate({ description: 'Replaces "kind" in the header, if it is not empty' }),
  title: delve.title.to.annotate({ description: "The name of the theme or domain" }),
  tagline: delve.tagline.to.annotate({ description: "The description below the title" }),
  features: Schema.Array(StrictRow).annotate({ description: "The rows of the Features table" }),
  dangers: Schema.Array(StrictRow).annotate({ description: "The rows of the Dangers table" }),
  own: delve.own.annotate({ description: "The card has its own roll ranges or its own number of rows" }),
  ...strictCard,
} satisfies Described<typeof delve>).annotate({ identifier: "DelveCard" })

const cardsOf = <Card extends Schema.Top>(card: Card) =>
  Schema.Array(card).annotate({ description: "The cards, in the order of the deck" })

const IronswornDeck = Schema.Struct({
  ...strictSettings,
  ...strictMoves,
  cards: cardsOf(StrictAssetCard),
} satisfies Described<typeof Asset.AssetDeck.fields>).annotate({
  identifier: "IronswornDeck",
  description: "Ironsworn assets",
})

const DelveDeck = Schema.Struct({
  ...strictSettings,
  cards: cardsOf(StrictDelveCard),
} satisfies Described<typeof Delve.DelveDeck.fields>).annotate({
  identifier: "DelveDeck",
  description: "Delve themes and domains",
})

const StarforgedDeck = Schema.Struct({
  game: Star.StarGame.annotate({ description: "The game, which selects the style of the cards" }),
  ...strictSettings,
  ...strictMoves,
  cards: cardsOf(StrictStarCard),
} satisfies Described<ReturnType<typeof Star.starDeck>["fields"]>).annotate({
  identifier: "StarforgedDeck",
  description: "Starforged or Sundered Isles assets",
})

const StrictDeck = Schema.Union([IronswornDeck, DelveDeck, StarforgedDeck])

/** The JSON Schema of a deck file, in the draft 2020-12 */
export const deckJsonSchema = () => {
  const { schema, definitions } = Schema.toJsonSchemaDocument(StrictDeck, { onExcessProperty: "error" })
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: "Ironsworn Forge deck",
    description: "A deck file as the Ironsworn Forge saves it. The app also opens files with missing keys.",
    ...schema,
    $defs: definitions,
  }
}
