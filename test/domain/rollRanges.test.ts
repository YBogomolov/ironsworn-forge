import { describe, expect, it } from "@effect/vitest"
import { blankDelve, setOwnRanges } from "../../src/domain/DelveDeck.ts"
import { describeRangeProblem, nextRange, parseRange, stripRoll } from "../../src/domain/rollRanges.ts"

const withFeatures = (...ranges: ReadonlyArray<string>) => ({
  ...setOwnRanges(blankDelve("Theme"), true),
  features: ranges.map((r) => ({ r, t: "" })),
})

describe("parseRange", () => {
  it.each([
    ["7", [7, 7]],
    ["21-43", [21, 43]],
    ["99–00", [99, 100]],
    [" 1 - 4 ", [1, 4]],
  ])("reads %s", (input, range) => expect(parseRange(input)).toEqual(range))

  it.each(["", "a", "9-3", "1-101", "1-2-3"])("refuses %j", (input) => expect(parseRange(input)).toBeNull())
})

describe("describeRangeProblem", () => {
  it.each(["Theme", "Domain"] as const)("accepts the standard rows of a %s", (kind) => {
    const card = blankDelve(kind)
    expect(describeRangeProblem(card, "features")).toBe("")
    expect(describeRangeProblem(card, "dangers")).toBe("")
  })

  it("finds each kind of problem", () => {
    expect(describeRangeProblem(withFeatures("x"), "features")).toMatch(/is not a roll range/)
    expect(describeRangeProblem(withFeatures("1-4", "6-20"), "features")).toBe("No row covers 5.")
    expect(describeRangeProblem(withFeatures("1-4", "4-20"), "features")).toMatch(/repeats a number/)
    expect(describeRangeProblem(withFeatures("1-10"), "features")).toMatch(/^No row covers 11-/)
    expect(describeRangeProblem(withFeatures("1-90"), "features")).toMatch(/^A theme stops at/)
  })
})

describe("nextRange", () => {
  it("continues after the last row", () => {
    expect(nextRange(withFeatures("1-4"), "features")).toBe("5")
    expect(nextRange(withFeatures("1-99"), "features")).toBe("00")
    expect(nextRange(withFeatures("1-00"), "features")).toBe("")
  })
})

describe("stripRoll", () => {
  it.each([
    ["1-4  Hidden door", "Hidden door"],
    ["- Hidden door", "Hidden door"],
    ["12. Hidden door", "Hidden door"],
    ["Hidden door", "Hidden door"],
  ])("%j", (line, text) => expect(stripRoll(line)).toBe(text))
})
