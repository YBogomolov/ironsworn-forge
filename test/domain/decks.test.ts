import { describe, expect, it } from "@effect/vitest"
import { selectedCard, start } from "../../src/app/Session.ts"
import type { ModeId } from "../../src/modes/Mode.ts"
import { MODES, MODE_IDS } from "../../src/modes/registry.ts"

const HOSTILE = '"><img src=x onerror=alert(1)>'

const hostileFiles: ReadonlyArray<readonly [string, unknown]> = [
  ["null", null],
  ["a text", "deck"],
  ["cards that are not a list", { cards: "x" }],
  ["cards of wrong types", { cards: [null, 7, "x", [], { abilities: "x", fields: 3, track: "y", icon: 5 }] }],
  [
    "markup in all fields",
    {
      name: HOSTILE,
      paper: HOSTILE,
      cards: [
        {
          kind: HOSTILE,
          title: HOSTILE,
          fields: [HOSTILE],
          colour: HOSTILE,
          ink: HOSTILE,
          abilities: [{ text: HOSTILE }, null],
          features: [{ r: HOSTILE, t: HOSTILE }, null],
          track: { kind: "numbers", max: HOSTILE, cells: 1e9, spare: -4 },
          icon: { ref: HOSTILE, scale: HOSTILE, rot: 1e9 },
        },
      ],
    },
  ],
]

describe.each(MODE_IDS)("the %s deck", (id: ModeId) => {
  const roundTrip = <K extends ModeId>(mode: K) => {
    const { decode, encode, startDeck } = MODES[mode]
    return { encoded: encode(startDeck), once: decode(encode(startDeck)), startDeck }
  }

  it("does not change when it is saved and opened", () => {
    const { once, startDeck } = roundTrip(id)
    expect(once).toEqual(startDeck)
  })

  it("is plain JSON in a file", () => {
    const { encoded } = roundTrip(id)
    expect(JSON.parse(JSON.stringify(encoded))).toEqual(encoded)
  })

  const reopen = <K extends ModeId>(mode: K, content: unknown) => {
    const deck = MODES[mode].decode(content)
    return { deck, again: MODES[mode].decode(MODES[mode].encode(deck)) }
  }
  it.each(hostileFiles)("opens a file with %s", (_, content) => {
    const { deck, again } = reopen(id, content)
    for (const card of deck.cards) {
      expect(Number.isFinite(card.icon.scale)).toBe(true)
    }
    expect(again).toEqual(deck)
  })

  it("has a card also if the file is empty", () => {
    const check = <K extends ModeId>(mode: K) => {
      const session = start(MODES[mode], MODES[mode].decode({ cards: [] }))
      expect(session.deck.cards).toHaveLength(1)
      expect(selectedCard(MODES[mode], session)).toBe(session.deck.cards[0])
    }
    check(id)
  })
})

describe("official cards", () => {
  it.each([
    ["asset", 78],
    ["delve", 20],
    ["starforged", 148],
    ["isles", 148],
  ] as const)("%s has %i cards", (id, count) => {
    const { templates } = MODES[id]
    expect(templates).toHaveLength(count)
    expect(templates.every(({ title, card }) => title !== "" && card.official)).toBe(true)
  })

  it("keep the source of a Starforged or Sundered Isles card", () => {
    const sources = (id: "starforged" | "isles", file: object) =>
      MODES[id].decode(file).cards.map(({ source }) => source)
    const cards = [{ official: true }, { official: true, source: "starforged" }, { title: "Own" }]
    expect(sources("isles", { cards })).toEqual(["sundered-isles", "starforged", ""])
    // An appended file of the other game
    expect(sources("starforged", { game: "sundered-isles", cards })).toEqual([
      "sundered-isles",
      "starforged",
      "",
    ])
  })
})
