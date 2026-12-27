import { Schema } from "effect"
import officialCards from "../data/ironsworn.json" with { type: "json" }
import { type AssetCard, AssetDeck, blankAsset } from "../domain/AssetDeck.ts"
import { libraryIcon } from "../domain/Icon.ts"
import { toRecord } from "../domain/lenient.ts"
import { describeAssetFit, renderAsset, renderAssetBack } from "../render/assetCard.ts"
import type { Mode } from "./Mode.ts"
import { ASSET_SHEET, ASSET_SIZE, mergeMoves } from "./shared.ts"

const decode = Schema.decodeUnknownSync(AssetDeck)

const sampleCards: ReadonlyArray<AssetCard> = [
  {
    ...blankAsset(),
    type: "Combat Talent",
    title: "Vow-blade",
    preamble: "If you wield a blade that is bound to a vow...",
    icon: libraryIcon("lorc/broadsword"),
    track: { kind: "numbers", max: 3, cells: 4 },
    abilities: [
      {
        on: true,
        text: "When you Strike or Clash and score a strong hit, take +1 resolve. When you Strike, you may add +resolve (decide before rolling). If you do, reset your resolve to 0.",
      },
      {
        on: false,
        text: "When you Enter the Fray against a foe who stands between you and your vow, add +1 and take +1 resolve on a hit.",
      },
      { on: false, text: "When you Clash while your resolve is at +3, reroll any dice." },
    ],
  },
  {
    ...blankAsset(),
    type: "Companion",
    title: "Goat",
    fields: ["Name"],
    preamble: "Your goat goes where it wants. Most days, that is with you.",
    icon: libraryIcon("skoll/goat"),
    track: { kind: "numbers", max: 3, cells: 6 },
    abilities: [
      {
        on: false,
        text: "**Sure-footed:** When you Undertake a Journey through hills or mountains, add +1 and take +1 momentum on a strong hit.",
      },
      {
        on: false,
        text: "**Stubborn:** When you Secure an Advantage by having your goat charge a foe, add +1. On a strong hit, the foe is also knocked down.",
      },
      { on: false, text: "**Loyal:** When you Endure Stress in the company of your goat, add +1." },
    ],
  },
]

export const assetMode: Mode<"asset"> = {
  id: "asset",
  hash: "assets",
  name: "Ironsworn",
  storageKey: "asset-forge-v1",
  startDeck: { ...decode({ cards: [] }), cards: sampleCards },
  decode: (file) => decode(toRecord(file)),
  encode: Schema.encodeSync(AssetDeck),
  blank: blankAsset,
  newCards: [{ label: "New card", make: (current) => ({ ...blankAsset(), type: current.type }) }],
  mergeSettings: mergeMoves,

  subtitle: (card) => card.type,
  render: renderAsset,
  renderBack: renderAssetBack,
  fits: (fit) => fit.fits,
  describeFit: describeAssetFit,

  size: ASSET_SIZE,
  zoom: 1.7,
  sheet: ASSET_SHEET,
  fonts: ["Minion Pro", "Minion Pro Italic", "Minion Pro Bold", "Modesto Poster", "Modesto Expanded"],
  templates: decode({ cards: officialCards }).cards.map((card) => ({
    title: card.title,
    subtitle: card.type,
    card: { ...card, official: true },
  })),
  templateHint: `Search the ${officialCards.length} official assets`,
  types: ["Companion", "Path", "Combat Talent", "Ritual"],
  iconHint: "axe",
  iconSubjects:
    "sword bow hammer lance axe shield gun horn dragon dinosaur claw fang wing feather trap bomb potion meat mushroom insect armor camp".split(
      " ",
    ),
  credits: {
    official:
      "Includes text from Ironsworn Assets by Shawn Tomkin, tomkinpress.com, CC BY 4.0, with possible changes.",
    layout: "Card layout after Ironsworn Assets by Shawn Tomkin, CC BY 4.0.",
  },
}
