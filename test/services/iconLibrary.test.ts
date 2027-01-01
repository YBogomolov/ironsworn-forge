import { describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"
import { BUILT_IN_ICONS, SWORD } from "../../src/domain/builtInIcons.ts"
import { IconLibrary } from "../../src/services/IconLibrary.ts"
import { answerAll, fakeHttp, fakeStorage, testLayer } from "../layers.ts"

describe("IconLibrary", () => {
  it.effect("loads an icon one time and keeps it in the storage", () => {
    const storage = fakeStorage()
    const http = fakeHttp(answerAll)
    return Effect.gen(function* () {
      const library = yield* IconLibrary
      expect(yield* library.load(["lorc/cat", "lorc/cat", ""])).toEqual([])
      expect(yield* library.load(["lorc/cat"])).toEqual([])
      expect(http.requests).toHaveLength(1)
      expect((yield* library.shapes).get("lorc/cat")).toBe("M1 1z")
      expect(JSON.parse(storage.getItem("ironsworn-forge-icons") ?? "")).toEqual({ "lorc/cat": "M1 1z" })
    }).pipe(Effect.provide(testLayer(storage, http)))
  })

  it.effect("reports a failure, and tries again on the next call", () => {
    let isOnline = false
    const http = fakeHttp((url) => (isOnline ? answerAll(url) : undefined))
    return Effect.gen(function* () {
      const library = yield* IconLibrary
      expect(yield* library.load(["lorc/cat"])).toEqual(["lorc/cat"])
      expect((yield* Effect.flip(library.index)).message).toBe("The icon index did not load")
      isOnline = true
      expect(yield* library.load(["lorc/cat"])).toEqual([])
      expect(yield* library.index).toContainEqual({
        author: "lorc",
        name: "cat",
        tags: ["Ancient Egypt", "Animal", "Arimaa", "Mammal"],
      })
    }).pipe(Effect.provide(testLayer(fakeStorage(), http)))
  })

  it.effect("does not send a reference that is not an icon name", () => {
    const http = fakeHttp(answerAll)
    return Effect.gen(function* () {
      const library = yield* IconLibrary
      expect(yield* library.load(["../../secret", "a/b?c"])).toEqual(["../../secret", "a/b?c"])
      expect(http.requests).toEqual([])
    }).pipe(Effect.provide(testLayer(fakeStorage(), http)))
  })

  it.effect("has the sword without a request", () => {
    const http = fakeHttp(answerAll)
    return Effect.gen(function* () {
      const library = yield* IconLibrary
      expect(yield* library.load([SWORD])).toEqual([])
      expect((yield* library.shapes).get(SWORD)).toMatch(/^M/)
      expect(http.requests).toEqual([])
    }).pipe(Effect.provide(testLayer(fakeStorage(), http)))
  })

  it.effect("starts with a broken storage", () =>
    Effect.gen(function* () {
      const library = yield* IconLibrary
      expect(yield* library.shapes).toEqual(BUILT_IN_ICONS)
    }).pipe(Effect.provide(testLayer(fakeStorage({ "ironsworn-forge-icons": "{" }), fakeHttp(answerAll)))),
  )
})
