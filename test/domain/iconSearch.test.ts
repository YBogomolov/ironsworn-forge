import { describe, expect, it } from "@effect/vitest"
import iconTags from "../../src/data/icon-tags.json" with { type: "json" }
import { countTags, searchIcons } from "../../src/domain/iconSearch.ts"
import { relatedTags } from "../../src/domain/iconSynonyms.ts"

const icon = (ref: string, ...tags: ReadonlyArray<string>) => {
  const [author = "", name = ""] = ref.split("/")
  return { author, name, tags }
}
const BLADE = "Blade, Sword & Knife"
const index = [
  icon("lorc/swordfish", "Fish"),
  icon("delapouite/two-handed-sword", BLADE),
  icon("lorc/sword", BLADE),
  icon("lorc/katana", BLADE),
  icon("lorc/cat", "Mammal"),
  icon("delapouite/spaceship", "Space", "Vehicle"),
  icon("delapouite/starfighter", "Space", "Vehicle"),
  icon("delapouite/car", "Vehicle"),
  icon("lorc/new-moon"),
]
const search = (query: string, ...tags: ReadonlyArray<string>) => {
  const { named, related } = searchIcons(index, { query, tags })
  return [named, related].map((icons) => icons.map(({ name }) => name))
}

describe("searchIcons", () => {
  it("puts complete words first, and then the other icons with the tag", () =>
    expect(search("sword")).toEqual([["sword", "two-handed-sword", "swordfish"], ["katana"]]))
  it("needs all words, in the name or in a tag", () => {
    expect(search("Two sword")).toEqual([["two-handed-sword"], []])
    expect(search("vehicle star")).toEqual([[], ["starfighter"]])
  })
  it("finds authors", () => expect(search("lorc cat")).toEqual([["cat"], []]))
  it("finds the tags for a synonym, and needs all tags of a group", () =>
    expect(search("spaceship")).toEqual([["spaceship"], ["starfighter"]]))
  it("finds the plural of a tag", () => expect(search("vehicles")[1]).toHaveLength(3))
  it("gives all icons without a word", () => {
    const [named, related] = search(" ")
    expect(named).toEqual(index.map(({ name }) => name).toSorted())
    expect(related).toEqual([])
  })
  it("gives only the icons that have all selected tags", () => {
    expect(search("", "Vehicle", "Space")[0]).toEqual(["spaceship", "starfighter"])
    expect(search("cat", "Space")).toEqual([[], []])
  })
})

describe("countTags", () => {
  it("counts the icons of each tag, in the order of the alphabet", () =>
    expect(countTags(index.slice(4, 8))).toEqual([
      ["Mammal", 1],
      ["Space", 2],
      ["Vehicle", 3],
    ]))
})

describe("relatedTags", () => {
  it("has only tags that exist, and that have icons in common", () => {
    const refs = new Map(Object.entries(iconTags))
    const empty = [...relatedTags].flatMap(([word, groups]) =>
      groups
        .filter((group) => {
          const [first = [], ...others] = group.map((tag) => refs.get(tag) ?? [])
          return !first.some((ref) => others.every((other) => other.includes(ref)))
        })
        .map((group) => `${word}: ${group.join(" + ")}`),
    )
    expect(empty).toEqual([])
  })
})
