/** The command "npm run deck:check", with the production build. */
import { type ChildProcess, execFileSync, spawn } from "node:child_process"
import { once } from "node:events"
import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { type Page, expect, test } from "@playwright/test"
import { Effect } from "effect"
import { type CheckOptions, checkDeck } from "../scripts/deck-check/check.ts"
import { describeReport, hasProblem } from "../scripts/deck-check/report.ts"
import { answer } from "./fixtures.ts"

const ROOT = join(import.meta.dirname, "..")
const LONG = "Too many words for one card. ".repeat(100)

const card = (title: string, text = "A short text.", more: object = {}) => ({
  type: "Path",
  title,
  abilities: [{ on: true, text }],
  ...more,
})
const deck = (cards: ReadonlyArray<object>, game = "starforged") => JSON.stringify({ game, cards })

/** The library has no icon with the name "no-such-icon". */
const preparePage = async (page: Page): Promise<void> => {
  await page.route("**/*", answer)
  await page.route("**/no-such-icon.svg", (route) => route.fulfill({ status: 404 }))
}

const check = (json: string, options: CheckOptions = {}) =>
  Effect.runPromise(checkDeck(json, { preparePage, ...options }))

test("a valid deck has no problem", async () => {
  const report = await check(deck([card("One", "Text", { icon: { ref: "lorc/cat" } }), card("Two")]))
  expect(report.problems).toEqual([])
  expect(report.cards.map(({ number, title, status }) => [number, title, status])).toEqual([
    [1, "One", "standard"],
    [2, "Two", "standard"],
  ])
  expect(hasProblem(report)).toBe(false)
  expect(describeReport(report, false)).toMatch(
    /2 cards: 2 standard, 0 reduced, 0 too long\. Fonts: (commercial|substitute)$/,
  )
})

const delveCard = (title: string, text: string) => ({
  kind: "Theme",
  title,
  features: [{ r: "1-4", t: text }],
  dangers: [],
})
const modes = [
  ["assets", JSON.stringify({ cards: [card("Good"), card("Long", LONG)] })],
  ["delve", JSON.stringify({ cards: [delveCard("Good", "Text"), delveCard("Long", LONG)] })],
  ["starforged", deck([card("Good"), card("Long", LONG)])],
  ["sundered-isles", deck([card("Good"), card("Long", LONG)], "sundered-isles")],
] as const

for (const [mode, json] of modes) {
  test(`finds a text that is too long in the mode ${mode}`, async () => {
    const report = await check(json)
    expect(report.mode).toBe(mode)
    expect(report.cards.map(({ status }) => status)).toEqual(["standard", "too long"])
    expect(hasProblem(report)).toBe(true)
  })
}

test("the example decks in AGENTS.md have no problem", async () => {
  const text = await readFile(join(ROOT, "AGENTS.md"), "utf8")
  const decks = [...text.matchAll(/```json\n(.*?)```/gs)].map(([, json = ""]) => json)
  const reports = await Promise.all(decks.map((json) => check(json)))
  expect(reports.map(({ mode }) => mode)).toEqual(["starforged", "delve"])
  expect(reports.filter(hasProblem)).toEqual([])
})

test("finds an invalid value and unknown icons", async () => {
  const report = await check(
    deck([
      card("One", "Text", { icon: { ref: "lorc/no-such-icon" } }),
      card("Two", "Text", { track: { kind: "numbers", max: 12 }, icon: { ref: "not a reference" } }),
    ]),
  )
  expect(report.problems).toEqual([
    { path: "cards[1].track.max", message: "12 changed to 8" },
    { path: "cards[0].icon.ref", message: 'the icon library has no icon "lorc/no-such-icon"' },
    { path: "cards[1].icon.ref", message: 'the icon library has no icon "not a reference"' },
  ])
  expect(report.cards).toHaveLength(2)
})

test("continues with one warning if the icon library is not available", async () => {
  const report = await check(
    deck([
      card("One", "Text", { icon: { ref: "lorc/cat" } }),
      card("Two", "Text", { icon: { ref: "lorc/dog" } }),
    ]),
    {
      preparePage: async (page) => {
        await preparePage(page)
        await page.route("**/game-icons/**", (route) => route.abort())
      },
    },
  )
  expect(report.warnings.filter((warning) => warning.includes("icon library"))).toHaveLength(1)
  expect(hasProblem(report)).toBe(false)
})

test("limits the check and the contact sheet to one card", async () => {
  const testInfo = test.info()
  const json = deck([card("One", LONG, { note: 1 }), card("Two", "Text", { icon: { ref: "lorc/cat" } })])
  const width = async (name: string, options: CheckOptions) => {
    const png = testInfo.outputPath(name)
    const report = await check(json, { ...options, png })
    // The header of a PNG file has the width at byte 16.
    return { report, width: (await readFile(png)).readUInt32BE(16) }
  }
  const [all, one] = await Promise.all([width("all.png", {}), width("one.png", { card: "two" })])
  expect(one.report.cards.map(({ number }) => number)).toEqual([2])
  expect(hasProblem(one.report)).toBe(false)
  expect(all.width).toBeGreaterThan(one.width * 1.8)
})

const start = (...args: ReadonlyArray<string>): ChildProcess =>
  spawn(process.execPath, ["--experimental-strip-types", "--no-warnings", "scripts/deckCheck.ts", ...args], {
    cwd: ROOT,
  })

const isActive = (pid: number): boolean => {
  try {
    return process.kill(pid, 0)
  } catch {
    return false
  }
}

/** Gives the process ids of all programs that the command started. */
const childrenOf = (parent: number): ReadonlyArray<number> => {
  const rows = execFileSync("ps", ["-A", "-o", "pid=,ppid="], { encoding: "utf8" })
    .trim()
    .split("\n")
    .map((line) => line.trim().split(/\s+/).map(Number))
  const find = (id: number): ReadonlyArray<number> =>
    rows.flatMap(([pid, ppid]) => (ppid === id && pid !== undefined ? [pid].concat(find(pid)) : []))
  return find(parent)
}

const exitCodeOf = async (command: ChildProcess): Promise<number | null> => {
  await once(command, "exit")
  return command.exitCode
}

test("gives the exit codes and stops its browser", async () => {
  const testInfo = test.info()
  const good = testInfo.outputPath("good.json")
  const bad = testInfo.outputPath("bad.json")
  await writeFile(good, deck([card("One")]))
  await writeFile(bad, deck([card("One", "Text", { note: 1 })]))
  const run = async (file: string) => {
    const command = start(file)
    const seen = new Set<number>()
    const timer = setInterval(() => {
      for (const pid of childrenOf(command.pid ?? 0)) seen.add(pid)
    }, 50)
    const code = await exitCodeOf(command)
    clearInterval(timer)
    return { code, seen: [...seen] }
  }
  const results = await Promise.all([good, bad, "no-such-file.json"].map(run))
  expect(results.map(({ code }) => code)).toEqual([0, 1, 2])
  expect(results[0]?.seen).not.toEqual([])
  await expect.poll(() => results.flatMap(({ seen }) => seen).filter(isActive)).toEqual([])
})

test("stops its browser on Ctrl+C", async () => {
  const testInfo = test.info()
  const file = testInfo.outputPath("deck.json")
  await writeFile(file, deck([card("One")]))
  const command = start(file)
  let pids: ReadonlyArray<number> = []
  await expect
    .poll(
      () => {
        pids = childrenOf(command.pid ?? 0)
        return pids.length
      },
      { intervals: [20] },
    )
    .toBeGreaterThan(0)
  const exit = exitCodeOf(command)
  command.kill("SIGINT")
  expect(await exit).toBe(2)
  await expect.poll(() => pids.filter(isActive)).toEqual([])
})
