import { describe, expect, it } from "@effect/vitest"
import { shortNames } from "../../src/services/OwnIcons.ts"
import { recolour } from "../../src/services/svg.ts"

describe("recolour", () => {
  it("makes two tones", () => {
    expect(recolour(0.9, "two")).toEqual([255, 255, 255])
    expect(recolour(0.1, "two")).toEqual([65, 64, 66])
  })
  it("inverts", () => expect(recolour(0.1, "invert")).toEqual([255, 255, 255]))
})

describe("shortNames", () => {
  it("removes the words that all files share", () => {
    expect(shortNames(["icon_sword_512.svg", "icon_red cat_512.svg"])).toEqual(["sword", "red cat"])
  })
  it("always leaves a name", () => expect(shortNames(["a.svg", "a.svg"])).toEqual(["a", "a"]))
})
