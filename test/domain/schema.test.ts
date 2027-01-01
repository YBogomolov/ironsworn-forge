import { describe, expect, it } from "@effect/vitest"
import { Effect, Exit, JsonSchema, SchemaParser, SchemaRepresentation } from "effect"
import committed from "../../schema/deck.schema.json" with { type: "json" }
import { deckJsonSchema } from "../../src/domain/strictDeck.ts"
import type { ModeId } from "../../src/modes/Mode.ts"
import { MODES, MODE_IDS } from "../../src/modes/registry.ts"

const files = import.meta.glob<unknown>("../../src/data/*.json", { eager: true, import: "default" })
const cardFiles = { asset: "ironsworn", delve: "delve", starforged: "starforged", isles: "sundered-isles" }

/** The validator reads the committed file, and not the Effect schemas. */
const validator = SchemaRepresentation.fromJsonSchemaDocument(JsonSchema.fromSchemaDraft2020_12(committed), {
  patterns: "apply",
})
const validate = SchemaParser.makeEffect(validator)
const isValid = (deck: unknown): boolean =>
  Exit.isSuccess(Effect.runSyncExit(validate(deck, { parseOptions: { onExcessProperty: "error" } })))

const save = <K extends ModeId>(id: K, content: unknown): unknown =>
  JSON.parse(JSON.stringify(MODES[id].encode(MODES[id].decode(content))))

const saveFirstDeck = <K extends ModeId>(id: K): unknown => MODES[id].encode(MODES[id].startDeck)

describe("the JSON Schema of the deck files", () => {
  it('is current. If this test fails, run "npm run schema"', () => {
    expect(committed).toEqual(JSON.parse(JSON.stringify(deckJsonSchema())))
  })

  it("covers each file with cards", () => {
    const names = Object.keys(files).map((path) => path.replace(/^.*\/(.*)\.json$/, "$1"))
    expect(names.toSorted()).toEqual([...Object.values(cardFiles), "icon-tags"].toSorted())
  })

  it.each(MODE_IDS)("accepts the official cards and the first deck of the mode %s", (id) => {
    const cards = files[`../../src/data/${cardFiles[id]}.json`]
    expect(cards).toBeInstanceOf(Array)
    expect(isValid(save(id, { cards }))).toBe(true)
    expect(isValid(saveFirstDeck(id))).toBe(true)
  })

  it("accepts own pictures", () => {
    const picture = { data: "data:image/png;base64,AA", fit: [1, 2, 3], src: "<svg/>", style: "two" }
    const deck = save("starforged", {
      backOwn: picture,
      cards: [{ icon: picture }, { icon: { data: picture.data } }],
    })
    expect(deck).toMatchObject({ backOwn: picture, cards: [{ icon: picture }, {}] })
    expect(isValid(deck)).toBe(true)
  })

  const { art: _, ...icon } = MODES.starforged.blank().icon
  const numbers = { kind: "numbers", max: 5, spare: 0, conditions: [] }
  /** Gives a saved deck with a change that the app does not make. */
  const deckWith = (change: object): unknown =>
    JSON.parse(
      JSON.stringify({
        ...MODES.starforged.startDeck,
        cards: [{ ...MODES.starforged.blank(), icon, track: numbers, ...change }],
      }),
    )
  it.each([
    ["an unknown key", { id: 1 }],
    ["a track that is too long", { track: { ...numbers, max: 9 } }],
    ["a track of Ironsworn", { track: { kind: "numbers", max: 5, cells: 6 } }],
    ["too many write-in lines", { fields: ["a", "b", "c", "d"] }],
    ["an unknown color", { colour: "pink" }],
    ["an incorrect icon", { icon: { ...icon, ref: "cat" } }],
    ["a missing text", { title: undefined }],
  ])("refuses a card with %s", (_name, change) => {
    expect(isValid(deckWith({}))).toBe(true)
    expect(isValid(deckWith(change))).toBe(false)
  })

  it("has a description for each field", () => {
    const missing = Object.entries(committed.$defs).flatMap(([name, { properties }]) =>
      Object.entries(properties)
        .filter(([, field]: [string, object]) => !("description" in field) && !("$ref" in field))
        .map(([key]) => `${name}.${key}`),
    )
    expect(missing).toEqual([])
  })
})
