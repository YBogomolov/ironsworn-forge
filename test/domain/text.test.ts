import { describe, expect, it } from "@effect/vitest"
import { IRONSWORN_MOVES, STARFORGED_MOVES, joinMoveNames, moveMatcher } from "../../src/domain/moves.ts"
import {
  curlyQuotes,
  parseAssetBlocks,
  parseAssetText,
  parseStarBlocks,
  parseStarText,
  splitList,
} from "../../src/domain/richText.ts"

describe("curlyQuotes", () => {
  it("curls quotes and apostrophes", () => {
    expect(curlyQuotes(`"It's" ('a')`)).toBe("“It’s” (‘a’)")
  })
})

describe("asset text", () => {
  const moves = moveMatcher(IRONSWORN_MOVES, "Track the Quarry")

  it("finds markup and move names", () => {
    expect(parseAssetText("**Name:** *you* can Strike", moves)).toEqual([
      { kind: "bold", text: "Name:" },
      { kind: "text", text: " " },
      { kind: "italic", text: "you" },
      { kind: "text", text: " can " },
      { kind: "move", text: "Strike" },
    ])
  })
  it("finds the move names of the user", () => {
    expect(parseAssetText("Track the Quarry", moves)).toEqual([{ kind: "move", text: "Track the Quarry" }])
  })
  it("leaves a one-word move plain at the start of a sentence", () => {
    expect(parseAssetText("Strike now", moves)).toEqual([{ kind: "text", text: "Strike now" }])
  })
  it("does not find a move in another word", () => {
    expect(parseAssetText("Strikers", moves)).toEqual([{ kind: "text", text: "Strikers" }])
  })
  it("splits options and write-in lines", () => {
    expect(parseAssetBlocks("- First\n- Bullet\no Circle\nLabel: ___\n\nText")).toEqual([
      { kind: "paragraph", text: "- First" },
      { kind: "bullet", text: "Bullet" },
      { kind: "circle", text: "Circle" },
      { kind: "writeIn", label: "Label", box: false },
      { kind: "paragraph", text: "Text" },
    ])
  })
})

describe("Starforged text", () => {
  it("finds clocks, boxes and underlined text", () => {
    expect(parseStarText("[clock 6] _Go_ [box]", null)).toEqual([
      { kind: "clock", segments: 6 },
      { kind: "move", text: "Go" },
      { kind: "text", text: " " },
      { kind: "tally" },
    ])
  })
  it("finds the moves of the playkit", () => {
    expect(parseStarText("When you Gather Information", moveMatcher(STARFORGED_MOVES, ""))).toContainEqual({
      kind: "move",
      text: "Gather Information",
    })
  })
  it("splits choices and write-in lines with a box", () => {
    expect(parseStarBlocks("o Heavy | 5 integrity\nName: ___ [ ]")).toEqual([
      { kind: "choice", left: "Heavy", right: "5 integrity" },
      { kind: "writeIn", label: "Name", box: true },
    ])
  })
})

describe("lists", () => {
  it("splits at commas and drops empty items", () => expect(splitList(" a, ,b,")).toEqual(["a", "b"]))
  it("joins own move names without duplicates", () => {
    const joined = joinMoveNames("Carve, Hunt", "Hunt, Skin")
    expect(splitList(joined)).toEqual(["Carve", "Hunt", "Skin"])
  })
})
