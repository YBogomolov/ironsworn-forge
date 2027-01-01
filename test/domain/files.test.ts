import { describe, expect, it } from "@effect/vitest"
import { Result } from "effect"
import { creditsOf } from "../../src/domain/credits.ts"
import { deckFileName, parseDeckFile } from "../../src/domain/deckFile.ts"
import { MODES } from "../../src/modes/registry.ts"

describe("parseDeckFile", () => {
  it.each([
    ["{", "The file is not valid JSON."],
    ["[]", "This file is not a deck."],
    ["null", "This file is not a deck."],
    ['{"cards":{}}', "This file is not a deck."],
  ])("refuses %s", (json, message) => {
    const result = parseDeckFile(json)
    expect(Result.isFailure(result) && result.failure.message).toBe(message)
  })

  it.each([
    [{ cards: [{ abilities: [] }] }, "ironsworn"],
    [{ cards: [null, { features: [] }] }, "delve"],
    [{ game: "starforged", cards: [] }, "starforged"],
    [{ game: "sundered-isles", cards: [] }, "sundered-isles"],
    [{ cards: [] }, "unknown"],
  ])("recognises %j", (content, format) => {
    const result = parseDeckFile(JSON.stringify(content))
    expect(Result.isSuccess(result) && result.success.format).toBe(format)
  })
})

describe("deckFileName", () => {
  it("keeps only safe characters", () => {
    expect(deckFileName("../Большая: охота 1")).toBe("Большая охота 1.json")
    expect(deckFileName("???")).toBe("deck.json")
  })
})

describe("creditsOf", () => {
  const { startDeck, credits } = MODES.asset
  it("names the icon authors of the printed cards", () => {
    const text = creditsOf({ ...startDeck, backs: false }, credits)
    expect(text).toMatch(/^Icons made by Lorc, Skoll, from game-icons\.net/)
  })
  it("does not name an author for the sword on the backs", () =>
    expect(creditsOf({ ...startDeck, backs: true }, credits)).toBe(
      creditsOf({ ...startDeck, backs: false }, credits),
    ))
  it("does not name an author if the deck has no cards", () =>
    expect(creditsOf({ ...startDeck, cards: [], backs: false }, credits)).toBe(credits.layout))

  it("gives the license of each game in a mixed deck", () => {
    const { startDeck: deck, templates, credits: texts } = MODES.starforged
    const textFor = (...groups: ReadonlyArray<string>) =>
      creditsOf(
        {
          ...deck,
          backs: false,
          cards: groups.flatMap((name) => templates.find(({ group }) => group === name)?.card ?? []),
        },
        texts,
      )
    const isles = "CC BY-NC-SA 4.0, with possible changes. Not for sale."
    expect(textFor("Starforged")).not.toContain(isles)
    expect(textFor("Starforged", "Sundered Isles")).toContain(texts.official)
    expect(textFor("Starforged", "Sundered Isles", "Sundered Isles").split(isles)).toHaveLength(2)
    expect(textFor("Sundered Isles")).toContain(isles)
    expect(textFor("Sundered Isles")).not.toContain("Starforged")
  })

  it("names each design in a deck without official text", () => {
    const { startDeck: deck, blank, credits: texts } = MODES.starforged
    const own = blank()
    const other = { ...own, design: "sundered-isles" } as const
    const textFor = (...cards: ReadonlyArray<typeof own>) =>
      creditsOf({ ...deck, backs: false, cards }, texts)
    expect(textFor(own)).not.toContain("Sundered Isles")
    expect(textFor(other)).not.toContain(texts.layout)
    expect(textFor(own, other)).toContain(`${texts.layout} ${MODES.isles.credits.layout}`)
  })
})
