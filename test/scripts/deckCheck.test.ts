import { describe, expect, it } from "@effect/vitest"
import { MODES } from "../../src/modes/registry.ts"
import { describeProblems, findProblems } from "../../scripts/deck-check/problems.ts"
import { type Report, describeReport, hasProblem, readFit } from "../../scripts/deck-check/report.ts"

const problemsOf = (mode: "asset" | "delve" | "starforged", content: unknown): ReadonlyArray<string> => {
  const check = (encoded: unknown) => describeProblems(findProblems(content, encoded))
  switch (mode) {
    case "asset":
      return check(MODES.asset.encode(MODES.asset.decode(content)))
    case "delve":
      return check(MODES.delve.encode(MODES.delve.decode(content)))
    case "starforged":
      return check(MODES.starforged.encode(MODES.starforged.decode(content)))
  }
}

describe("the problems of a deck file", () => {
  it("accepts the files that the app saves, and files without optional keys", () => {
    const { encode, startDeck } = MODES.starforged
    expect(problemsOf("starforged", encode(startDeck))).toEqual([])
    expect(problemsOf("starforged", { game: "starforged", cards: [{ title: "A" }] })).toEqual([])
    expect(problemsOf("delve", { cards: [{ kind: "Theme", features: ["Only a text"] }] })).toEqual([])
  })

  it("gives the path of a changed or dropped value", () => {
    const track = { kind: "numbers", max: 12, conditions: ["a", "b", "c"] }
    const icon = { ref: "", data: "no picture" }
    expect(problemsOf("starforged", { paper: "A5", cards: [{}, { track, icon, title: 7 }] })).toEqual([
      'paper: "A5" changed to "A4"',
      "cards[1].track.max: 12 changed to 8",
      'cards[1].track.conditions[2]: "c" was dropped, because the list is too long',
      'cards[1].icon.data: "no picture" is not valid and was dropped',
      'cards[1].title: 7 changed to "7"',
    ])
  })

  it("accepts the card ids and copies of older versions, but no other id", () => {
    const old = { title: "Old", id: "wcu4n249", copies: 2 }
    expect(problemsOf("asset", { cards: [old, old] })).toEqual([])
    expect(problemsOf("delve", { cards: [{ ...old, kind: "Theme" }] })).toEqual([])
    expect(problemsOf("starforged", { id: "a", cards: [{ ...old, icon: { id: "b" } }] })).toEqual([
      "id: unknown key",
      "cards[0].icon.id: unknown key",
    ])
  })

  it("joins the same unknown key of many cards", () => {
    expect(problemsOf("asset", { game: "x", cards: [{ note: 1 }, { note: 2 }, { it: 3 }] })).toEqual([
      "game: unknown key",
      "cards[*].note: unknown key (2 cards)",
      "cards[2].it: unknown key",
    ])
  })
})

describe("the fit messages of the page", () => {
  const assetFits = [
    { fit: { fits: true, step: 0, size: 9 }, expected: { status: "standard" } },
    { fit: { fits: true, step: 3, size: 9 }, expected: { status: "standard" } },
    { fit: { fits: true, step: 99, size: 8.4 }, expected: { status: "reduced", size: 8.4 } },
    { fit: { fits: false, excessLines: 2 }, expected: { status: "too long" } },
  ] as const
  it.each(assetFits)("are known for an asset: $fit", ({ fit, expected }) => {
    for (const mode of [MODES.asset, MODES.starforged, MODES.isles]) {
      expect(readFit(mode.describeFit(fit), !mode.fits(fit))).toMatchObject(expected)
    }
  })

  const noRows = { features: [], dangers: [] }
  const good = { longRows: noRows, longTagline: false, tooManyRows: false, smallRows: 0, emptyRows: 0 }
  const delveFits = [
    { fit: good, status: "standard" },
    { fit: { ...good, emptyRows: 2 }, status: "standard" },
    { fit: { ...good, smallRows: 1, emptyRows: 1 }, status: "reduced" },
    { fit: { ...good, longTagline: true }, status: "too long" },
    { fit: { ...good, tooManyRows: true }, status: "too long" },
    { fit: { ...good, longRows: { ...noRows, dangers: [1] }, smallRows: 1 }, status: "too long" },
  ]
  it.each(delveFits)("are known for a Delve card: $status", ({ fit, status }) => {
    expect(readFit(MODES.delve.describeFit(fit), !MODES.delve.fits(fit))?.status).toBe(status)
  })

  it("are different from the other messages of the page", () => {
    expect(readFit("The deck did not open. The file is not valid JSON.", true)).toBeUndefined()
  })
})

describe("the report", () => {
  const report: Report = {
    mode: "assets",
    fonts: "substitute",
    cards: [
      { number: 2, title: "Bow", status: "standard", message: "The text fits at the standard spacing." },
      { number: 3, title: "Tenakth", status: "reduced", size: 8.4, message: "The text fits at 8.4 pt." },
    ],
    problems: [],
    warnings: [],
  }

  it("has a line for each card that is not standard", () => {
    expect(describeReport(report, false)).toBe(
      "3 Tenakth: fits at 8.4 pt\n2 cards: 1 standard, 1 reduced, 0 too long. Fonts: substitute",
    )
    expect(describeReport(report, true)).toContain("2 Bow: the text fits at the standard spacing\n")
  })

  it("accepts a smaller text size", () => {
    expect(hasProblem(report)).toBe(false)
    expect(hasProblem({ ...report, problems: [{ path: "note", message: "unknown key" }] })).toBe(true)
  })
})
