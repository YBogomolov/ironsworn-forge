import { Schema } from "effect"
import officialCards from "../data/delve.json" with { type: "json" }
import { type DelveCard, DelveDeck, blankDelve, headerOf, standardRows } from "../domain/DelveDeck.ts"
import { libraryIcon } from "../domain/Icon.ts"
import { toRecord } from "../domain/lenient.ts"
import { delveFits, describeDelveFit, renderDelve, renderDelveBack } from "../render/delveCard.ts"
import type { DeckIn, Mode } from "./Mode.ts"

const decodeDeck = Schema.decodeUnknownSync(DelveDeck)

const CONTESTED: DelveCard = {
  ...blankDelve("Theme"),
  title: "Contested",
  tagline: "Two apex monsters claim this place.",
  icon: libraryIcon("lorc/crossed-claws", { scale: 99, x: -2 }),
  features: standardRows("Theme", "features", [
    "Fresh claw marks and tracks",
    "Broken trees or shattered rock",
    "Scales, blood or torn hide",
    "Herds in flight",
    "Silence where life belongs",
  ]),
  dangers: standardRows("Theme", "dangers", [
    "Monster tests your strength",
    "Monster charges without warning",
    "The rival arrives",
    "The fight blocks your path",
    "You stand between two monsters",
    "Wounded monster turns savage",
    "Scavengers gather for the loser",
    "Ground collapses under the fight",
    "Monster drives you from its turf",
    "Smaller monsters stampede",
    "The invader follows your trail",
    "The winner turns on you",
  ]),
}

const ANCIENT_FOREST: DelveCard = {
  ...blankDelve("Domain"),
  title: "Ancient forest",
  tagline: "One giant tree, and all that feeds on it.",
  icon: libraryIcon("delapouite/forest", { scale: 97, x: 1, y: 6 }),
  features: standardRows("Domain", "features", [
    "Winding trail between giant roots",
    "Dense undergrowth",
    "Hollow trunk",
    "Ledge of tangled vines",
    "Sunlit clearing",
    "Stream with shallow pools",
    "Walkway high in the canopy",
    "Wyvern nest",
    "Abandoned hunter camp",
  ]),
  dangers: standardRows("Domain", "dangers", [
    "Monster strikes from above",
    "Natural dam ready to burst",
    "Toxic plants or toads",
    "Angry parent guards the nest",
    "Rotten branches give way",
  ]),
}

/** The first version called the sample theme "Turf war", but the name of a theme is an adjective. */
const renameSample = (card: DelveCard): DelveCard =>
  card.kind === "Theme" && card.title === "Turf war" && card.tagline === CONTESTED.tagline
    ? { ...card, title: CONTESTED.title }
    : card

const decode = (file: unknown): DeckIn<"delve"> => {
  const deck = decodeDeck(toRecord(file))
  return { ...deck, cards: deck.cards.map(renameSample) }
}

const CARD_SIZE = { width: 198, height: 342 }
const GAP = 10

export const delveMode: Mode<"delve"> = {
  id: "delve",
  hash: "delve",
  name: "Delve",
  storageKey: "delve-forge-v1",
  startDeck: { ...decode({ cards: [] }), cards: [ANCIENT_FOREST, CONTESTED] },
  decode,
  encode: Schema.encodeSync(DelveDeck),
  blank: () => blankDelve("Domain"),
  newCards: [
    { label: "New domain", make: () => blankDelve("Domain") },
    { label: "New theme", make: () => blankDelve("Theme") },
  ],
  mergeSettings: (deck) => deck,

  subtitle: headerOf,
  render: renderDelve,
  renderBack: renderDelveBack,
  fits: delveFits,
  describeFit: describeDelveFit,

  size: CARD_SIZE,
  zoom: 1.5,
  sheet: {
    columns: 2,
    rows: 2,
    gap: GAP,
    // The marks cross the full page in the space between the cards.
    cutMarks: ({ width, height }, left, top) =>
      [0, 1].flatMap((i) => {
        const x = left + (CARD_SIZE.width + GAP) * i
        const y = top + (CARD_SIZE.height + GAP) * i
        return [
          `M${x + 0.5} 12V${height - 12}`,
          `M0 ${y + 0.5}H${width}`,
          `M${x + CARD_SIZE.width - 0.5} 12V${height - 12}`,
          `M0 ${y + CARD_SIZE.height - 0.5}H${width}`,
        ]
      }),
    markStyle: { stroke: "#b1b3b6", width: 1, dashes: "3 2" },
  },
  fonts: ["Minion Pro", "Modesto Poster", "Modesto Expanded"],
  templates: decode({ cards: officialCards })
    .cards.toSorted((a, b) => a.kind.localeCompare(b.kind, "en"))
    .map((card) => ({ title: card.title, subtitle: card.kind, card: { ...card, official: true } })),
  templateHint: `Search the ${officialCards.length} official domains and themes`,
  types: [],
  iconHint: "cave",
  iconSubjects:
    "forest tree cave mountain desert volcano swamp ice ruin castle tower nest wave leaf crystal bone skull fire claw dragon eye camp".split(
      " ",
    ),
  credits: {
    official:
      "Includes text from the Ironsworn: Delve theme and domain cards by Shawn Tomkin, tomkinpress.com, CC BY 4.0, with possible changes.",
    layout: "Card layout after Ironsworn: Delve by Shawn Tomkin, tomkinpress.com, CC BY 4.0.",
  },
}
