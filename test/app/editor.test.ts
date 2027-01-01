import { describe, expect, it, vi } from "@effect/vitest"
import { Effect } from "effect"
import { TestClock } from "effect/testing"
import { Editor } from "../../src/app/Editor.ts"
import * as Session from "../../src/app/Session.ts"
import { MODES } from "../../src/modes/registry.ts"
import { answerAll, fakeHttp, fakeStorage, testLayer } from "../layers.ts"

const KEY = "asset-forge-v1"
const starFile = (title: string, game = "starforged") =>
  JSON.stringify({ game, cards: [{ title, abilities: [] }] })

const run = <E>(test: Effect.Effect<void, E, Editor>, storage = fakeStorage()) =>
  test.pipe(Effect.provide(testLayer(storage, fakeHttp(answerAll))))

const assetTitles = Effect.gen(function* () {
  const editor = yield* Editor
  return (yield* editor.state).sessions.asset.deck.cards.map(({ title }) => title)
})
const setTitle = (title: string) =>
  Effect.flatMap(Editor, (editor) => editor.editCard("asset", (card) => ({ ...card, title })))

describe("Editor", () => {
  it.effect("makes one undo step from fast typing, and saves after a pause", () => {
    const storage = fakeStorage()
    return run(
      Effect.gen(function* () {
        const editor = yield* Editor
        yield* setTitle("A")
        yield* TestClock.adjust("300 millis")
        yield* setTitle("AB")
        yield* TestClock.adjust("300 millis")
        expect(storage.getItem(KEY)).toBeNull()
        yield* TestClock.adjust("300 millis")
        expect(storage.getItem(KEY)).toContain('"title":"AB"')
        yield* editor.undo
        expect(yield* assetTitles).toEqual(["Vow-blade", "Goat"])
        yield* editor.redo
        expect(yield* assetTitles).toEqual(["AB", "Goat"])
      }),
      storage,
    )
  })

  it.effect("undoes typing that is not committed yet", () =>
    run(
      Effect.gen(function* () {
        const editor = yield* Editor
        yield* setTitle("A")
        yield* editor.undo
        expect((yield* assetTitles)[0]).toBe("Vow-blade")
      }),
    ),
  )

  it.effect("keeps the choice on the same cards when the deck changes", () =>
    run(
      Effect.gen(function* () {
        const editor = yield* Editor
        const chosen = Effect.map(editor.state, ({ sessions: { asset } }) =>
          Session.chosenDeck(asset).cards.map(({ title }) => title),
        )
        yield* editor.chooseCard(1, true)
        expect(yield* chosen).toEqual(["Goat"])
        yield* editor.addCard(0)
        expect((yield* assetTitles)[2]).toBe("Goat")
        expect(yield* chosen).toEqual(["Goat"])
        yield* editor.moveCard(1)
        expect((yield* assetTitles)[1]).toBe("Goat")
        expect(yield* chosen).toEqual(["Goat"])
        yield* editor.undo
        expect(yield* chosen).toEqual(["Goat"])
        yield* editor.undo
        expect(yield* assetTitles).toEqual(["Vow-blade", "Goat"])
        expect(yield* chosen).toEqual(["Goat"])

        yield* editor.selectCard(1)
        yield* setTitle("Old goat")
        expect(yield* chosen).toEqual(["Old goat"])
        yield* editor.undo
        expect(yield* chosen).toEqual(["Goat"])
        yield* editor.removeCard
        expect(yield* chosen).toEqual([])
        yield* editor.chooseAllCards(true)
        expect(yield* chosen).toEqual(["Vow-blade"])
        yield* editor.newDeck
        expect(yield* chosen).toEqual([])
      }),
    ),
  )

  it.effect("adds, duplicates, moves and removes cards", () =>
    run(
      Effect.gen(function* () {
        const editor = yield* Editor
        yield* editor.duplicateCard
        expect(yield* assetTitles).toEqual(["Vow-blade", "Vow-blade", "Goat"])
        yield* editor.moveCard(1)
        expect(yield* assetTitles).toEqual(["Vow-blade", "Goat", "Vow-blade"])
        yield* editor.removeCard
        yield* editor.removeCard
        yield* editor.removeCard
        const { sessions, notice } = yield* editor.state
        expect(sessions.asset.deck.cards).toEqual([MODES.asset.blank()])
        expect(notice?.text).toMatch(/Use Undo/)
        yield* editor.undo
        expect(yield* assetTitles).toHaveLength(1)
      }),
    ),
  )

  it.effect("starts a new deck, and undo gives the previous deck back", () =>
    run(
      Effect.gen(function* () {
        const editor = yield* Editor
        yield* editor.editSettings({ name: "Mine", paper: "Letter" })
        yield* setTitle("Typed just now")
        const before = (yield* editor.state).sessions
        yield* editor.newDeck
        const { sessions, notice } = yield* editor.state
        expect(sessions.asset.deck).toEqual({ ...MODES.asset.startDeck, paper: "Letter" })
        expect(sessions.delve).toBe(before.delve)
        expect(notice?.text).toMatch(/Use Undo/)
        yield* editor.undo
        expect((yield* editor.state).sessions.asset.deck).toEqual(before.asset.deck)
      }),
    ),
  )

  it.effect("opens a file in the mode of its format", () =>
    run(
      Effect.gen(function* () {
        const editor = yield* Editor
        yield* editor.openDeck(starFile("Ship", "sundered-isles"))
        const { mode, sessions } = yield* editor.state
        expect(mode).toBe("isles")
        expect(sessions.isles.deck.cards.map(({ title }) => title)).toEqual(["Ship"])
        yield* editor.undo
        expect((yield* editor.state).sessions.isles.deck).toEqual(MODES.isles.startDeck)
      }),
    ),
  )

  it.effect("appends Starforged cards to a Sundered Isles deck", () =>
    run(
      Effect.gen(function* () {
        const editor = yield* Editor
        yield* editor.switchMode("isles")
        const before = (yield* editor.state).sessions.isles.deck
        yield* editor.appendDeck(starFile("Ship"))
        const { mode, sessions, notice } = yield* editor.state
        expect(mode).toBe("isles")
        expect(sessions.isles.deck.cards.slice(0, -1)).toEqual(before.cards)
        expect(sessions.isles.deck.name).toBe(before.name)
        expect(sessions.isles.selected).toBe(before.cards.length)
        expect(notice?.text).toBe("1 card added to the end of the deck. Use Undo to remove it.")
      }),
    ),
  )

  it.effect("does not change the deck if a file is not valid", () =>
    run(
      Effect.gen(function* () {
        const editor = yield* Editor
        const before = (yield* editor.state).sessions
        for (const json of ["{", "[]", '{"cards":[]}']) {
          expect((yield* Effect.flip(editor.appendDeck(json))).message).not.toBe("")
        }
        expect((yield* editor.state).sessions).toBe(before)
      }),
    ),
  )

  it.effect("reports a full storage", () => {
    const storage = fakeStorage()
    storage.isFull = true
    return run(
      Effect.gen(function* () {
        const editor = yield* Editor
        yield* setTitle("A")
        yield* editor.commit
        expect((yield* editor.state).notice).toEqual({
          text: "The browser storage is full. Use Save deck.",
          isProblem: true,
        })
      }),
      storage,
    )
  })

  it.effect("continues with the last mode and the saved deck", () =>
    run(
      Effect.gen(function* () {
        const { mode, sessions } = yield* (yield* Editor).state
        expect(mode).toBe("starforged")
        expect(sessions.starforged.deck.cards[0]?.title).toBe("Saved")
      }),
      fakeStorage({ "ironsworn-forge-mode": "starforged", "starforged-forge-v1": starFile("Saved") }),
    ),
  )

  it.effect("searches for icons after a pause, and uses the selected icon", () =>
    run(
      Effect.gen(function* () {
        const editor = yield* Editor
        yield* editor.openIcons("card")
        yield* Effect.promise(() => vi.waitFor(() => expect(editor.current().iconIndex).toHaveLength(2)))
        yield* editor.toggleIconTag("Mammal")
        expect((yield* editor.state).dialog).toMatchObject({ applied: "", status: "ready", tags: ["Mammal"] })
        yield* editor.toggleIconTag("Mammal")
        yield* editor.typeIconQuery("cat")
        expect((yield* editor.state).dialog).toMatchObject({ query: "cat", applied: "", tags: [] })
        yield* TestClock.adjust("200 millis")
        const { dialog } = yield* editor.state
        expect(dialog).toMatchObject({ applied: "cat", status: "ready" })
        yield* editor.chooseLibraryIcon("lorc/cat")
        const after = yield* editor.state
        expect(after.dialog.kind).toBe("none")
        expect(after.shapes.has("lorc/cat")).toBe(true)
        expect(after.sessions.asset.deck.cards[0]?.icon.ref).toBe("lorc/cat")
      }),
    ),
  )
})
