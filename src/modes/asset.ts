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
    title: "Long sword",
    preamble: "If you wield a long sword...",
    icon: libraryIcon("delapouite/katana"),
    track: { kind: "numbers", max: 3, cells: 4 },
    abilities: [
      {
        on: true,
        text: "When you Strike or Clash and score a strong hit, take +1 gauge. When you Strike, you may add +gauge (decide before rolling). If you do, reset your gauge to 0.",
      },
      {
        on: false,
        text: "When you Face Danger +edge by stepping through a monster’s attack, add +1 and take +1 gauge on a hit.",
      },
      { on: false, text: "When you Clash while your gauge is at +3, reroll any dice." },
    ],
  },
  {
    ...blankAsset(),
    type: "Companion",
    title: "Palico",
    fields: ["Name"],
    preamble: "Your Palico has your back, and your lunch.",
    icon: libraryIcon("lorc/cat"),
    track: { kind: "numbers", max: 3, cells: 6 },
    abilities: [
      {
        on: false,
        text: "**Forager:** When you Resupply by sending your Palico to gather, add +1 and take +1 momentum on a hit.",
      },
      {
        on: false,
        text: "**Plunderer:** When you Secure an Advantage by having your Palico harry a monster, add +1. On a strong hit, also take +1 supply.",
      },
      { on: false, text: "**Loyal:** When you Endure Harm in the company of your Palico, add +1." },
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
