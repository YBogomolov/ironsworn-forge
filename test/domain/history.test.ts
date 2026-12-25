import { describe, expect, it } from "@effect/vitest"
import * as History from "../../src/domain/History.ts"

const record = (...values: ReadonlyArray<number>) =>
  values.reduce((history, value) => History.record(history, value), History.start(0))

describe("History", () => {
  it("ignores a value that did not change", () => {
    const history = History.start({ a: [1] })
    expect(History.record(history, { a: [1] })).toBe(history)
  })
  it("moves back and forward", () => {
    const [undone, value] = History.move(record(1, 2), -1) ?? []
    expect(value).toBe(1)
    expect(undone && History.canRedo(undone)).toBe(true)
    expect(undone && History.move(undone, 1)?.[1]).toBe(2)
  })
  it("stops at both ends", () => {
    expect(History.move(record(), -1)).toBeUndefined()
    expect(History.move(record(1), 1)).toBeUndefined()
  })
  it("drops the undone values after a new value", () => {
    const [undone] = History.move(record(1, 2), -1) ?? []
    const next = History.record(undone ?? History.start(0), 9)
    expect(next.entries).toEqual([0, 1, 9])
    expect(History.canRedo(next)).toBe(false)
  })
  it("keeps 80 undo steps", () => {
    const history = record(...Array.from({ length: 200 }, (_, i) => i + 1))
    expect(history.position).toBe(80)
    expect(history.entries.at(-1)).toBe(200)
  })
})
