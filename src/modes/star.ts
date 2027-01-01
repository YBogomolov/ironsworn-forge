/** The modes of the two games that share the Starforged card format. */
import { Schema } from "effect"
import sunderedIslesCards from "../data/sundered-isles.json" with { type: "json" }
import starforgedCards from "../data/starforged.json" with { type: "json" }
import type { DeckDefaults } from "../domain/Deck.ts"
import { libraryIcon } from "../domain/Icon.ts"
import { toRecord } from "../domain/lenient.ts"
import {
  type StarCard,
  type StarDeck,
  type StarGame,
  blankStarCard,
  isStarGame,
  starDeck,
} from "../domain/StarDeck.ts"
import { describeStarFit, renderStar, renderStarBack } from "../render/star/card.ts"
import type { TextFit } from "../render/RenderedCard.ts"
import type { StarLook } from "../render/star/style.ts"
import type { Mode, ModeDefinition } from "./Mode.ts"
import { ASSET_SHEET, ASSET_SIZE, mergeMoves } from "./shared.ts"

interface OfficialSet {
  readonly name: string
  readonly cards: ReadonlyArray<object>
  readonly credit: string
}

/** The two games are compatible, so each mode offers the official cards of both. */
const OFFICIAL_SETS: Readonly<Record<StarGame, OfficialSet>> = {
  starforged: {
    name: "Starforged",
    cards: starforgedCards,
    credit:
      "Includes text from Ironsworn: Starforged Assets by Shawn Tomkin, tomkinpress.com, CC BY 4.0, with possible changes.",
  },
  "sundered-isles": {
    name: "Sundered Isles",
    cards: sunderedIslesCards,
    credit:
      "Includes text from Sundered Isles Assets by Shawn Tomkin, tomkinpress.com, CC BY-NC-SA 4.0, with possible changes. Not for sale.",
  },
}

interface StarOptions<K extends StarLook> {
  readonly id: K
  readonly game: StarGame
  readonly otherGame: StarGame
  readonly storageKey: string
  readonly backIcon: string
  readonly sampleCards: ReadonlyArray<StarCard>
  readonly types: ReadonlyArray<string>
  readonly iconHint: string
  readonly iconSubjects: string
  readonly layoutCredit: string
}

const makeStarMode = <K extends StarLook>(
  options: StarOptions<K>,
): ModeDefinition<K, StarCard, StarDeck, TextFit> => {
  const { id, game, otherGame, backIcon } = options
  const { name, credit } = OFFICIAL_SETS[game]
  const defaults: DeckDefaults = { name, backWord: name, backIcon, backs: false }
  const schema = starDeck(game, defaults)
  const decodeFields = Schema.decodeUnknownSync(schema)
  /** Older files do not have the source of an official card. It was then the game of the file. */
  const decode = (input: unknown): StarDeck => {
    const file = toRecord(input)
    const source = isStarGame(file["game"]) ? file["game"] : game
    const deck = decodeFields(file)
    const cards = deck.cards.map((card) => (card.official && card.source === "" ? { ...card, source } : card))
    return { ...deck, cards }
  }
  const templatesOf = (source: StarGame) => {
    const official = OFFICIAL_SETS[source].cards.map((card) => ({ ...card, official: true, source }))
    return decode({ cards: official }).cards.map((card) => ({
      title: card.title,
      subtitle: card.type,
      group: OFFICIAL_SETS[source].name,
      card,
    }))
  }
  // The cards of the game come first.
  const templates = [game, otherGame].flatMap(templatesOf)
  return {
    id,
    hash: game,
    name,
    storageKey: options.storageKey,
    startDeck: { ...decode({ cards: [] }), cards: options.sampleCards },
    decode,
    encode: Schema.encodeSync(schema),
    blank: blankStarCard,
    newCards: [{ label: "New card", make: ({ type, colour }) => ({ ...blankStarCard(), type, colour }) }],
    mergeSettings: mergeMoves,

    subtitle: (card) => card.type,
    render: renderStar(id),
    renderBack: renderStarBack(id),
    fits: (fit) => fit.fits,
    describeFit: describeStarFit,

    size: ASSET_SIZE,
    zoom: 1.7,
    sheet: ASSET_SHEET,
    fonts: ["Proxima Nova Condensed", "Poster Gothic Round Heavy", "Poster Gothic Round Bold"],
    templates,
    templateHint: `Search ${templates.length} official assets`,
    types: options.types,
    iconHint: options.iconHint,
    iconSubjects: options.iconSubjects.split(" "),
    credits: {
      official: credit,
      layout: options.layoutCredit,
      borrowed: ({ source }) => (source === otherGame ? OFFICIAL_SETS[source].credit : undefined),
    },
  }
}

const COMPANION_TRACK: StarCard["track"] = {
  kind: "numbers",
  max: 3,
  spare: 0,
  conditions: ["Out of action"],
}

export const starforgedMode: Mode<"starforged"> = makeStarMode({
  id: "starforged",
  game: "starforged",
  otherGame: "sundered-isles",
  storageKey: "starforged-forge-v1",
  backIcon: "lorc/ringed-planet",
  types: ["Command Vehicle", "Module", "Support Vehicle", "Path", "Companion", "Deed"],
  iconHint: "rocket",
  iconSubjects:
    "spaceship rocket robot laser planet star helmet satellite radar engine gear circuit alien gun shield crystal skull eye brain dna medical wrench",
  layoutCredit: "Card layout after Ironsworn: Starforged Assets by Shawn Tomkin.",
  sampleCards: [
    {
      ...blankStarCard(),
      type: "Companion",
      title: "Salvage drone",
      icon: libraryIcon("delapouite/delivery-drone", { y: 5 }),
      fields: ["Name"],
      track: COMPANION_TRACK,
      abilities: [
        {
          on: true,
          text: "Your drone sorts the wreckage of the Forge. When you Resupply or Gather Information by sending it into a derelict, add +1 and take +1 momentum on a hit.",
        },
        {
          on: false,
          text: "When you Check Your Gear for a spare part, you may roll +its health. On a strong hit with a match, the part has a history; envision who comes looking for it.",
        },
        {
          on: false,
          text: "When you Repair with the help of the drone, choose one.\n- Careful: Take +1 repair point.\n- Quick: Take +2 momentum on a hit.",
        },
      ],
    },
    {
      ...blankStarCard(),
      type: "Path",
      title: "Storm chaser",
      icon: libraryIcon("lorc/lightning-storm", { scale: 100, y: 2 }),
      preamble: "If you fly into the storms that others avoid...",
      abilities: [
        {
          on: true,
          text: "When you Set a Course through a dangerous storm, add +1. On a strong hit, take +1 momentum.",
        },
        {
          on: false,
          text: "[clock 6] When you Face Danger inside a storm and score a miss, you may fill one segment of a six-segment clock and reroll any dice. When the clock is filled, the storm finds you; Pay the Price.",
        },
        {
          on: false,
          text: "When you Finish an Expedition that crossed a storm, mark 1 extra tick on your discoveries legacy track.",
        },
      ],
    },
  ],
})

export const islesMode: Mode<"isles"> = makeStarMode({
  id: "isles",
  game: "sundered-isles",
  otherGame: "starforged",
  storageKey: "sundered-isles-forge-v1",
  backIcon: "lorc/compass",
  types: ["Command Vehicle", "Incidental Vehicle", "Module", "Support Vehicle", "Path", "Companion", "Deed"],
  iconHint: "anchor",
  iconSubjects:
    "ship anchor sail cannon compass map sword pistol skull kraken fish shark bird island wave treasure coin rope flag ghost moon storm",
  layoutCredit: "Card layout after Sundered Isles Assets by Shawn Tomkin.",
  sampleCards: [
    {
      ...blankStarCard(),
      type: "Companion",
      title: "Ship’s cat",
      icon: libraryIcon("lorc/cat", { x: -5 }),
      fields: ["Name"],
      track: COMPANION_TRACK,
      abilities: [
        {
          on: true,
          text: "Your cat walks the ship as if it were the captain. When you Hearten or Sojourn in its company, add +1.",
        },
        {
          on: false,
          text: "When you Gather Information below decks, the cat finds what does not belong. Roll +its health, and take +1 momentum on a hit.",
        },
        {
          on: false,
          text: "When you Endure Stress at sea, you may roll +its health. On a strong hit with a match, the crew takes it as a good omen; take +2 momentum.",
        },
      ],
    },
    {
      ...blankStarCard(),
      type: "Path",
      title: "Lamplighter",
      icon: libraryIcon("lorc/lantern-flame"),
      abilities: [
        {
          on: true,
          text: "You keep the old lights. When you Undertake an Expedition by night, choose one.\n- Burn bright: Add +1.\n- Burn low: Take +1 momentum on a hit.",
        },
        {
          on: false,
          text: "When you Explore a Waypoint that has a ruined light, you may Repair it. If you do, mark 1 tick on your discoveries legacy track.",
        },
        {
          on: false,
          text: "When you Swear an Iron Vow by the flame, reroll any dice. Name the flame.\nName: ___ [ ]",
        },
      ],
    },
  ],
})
