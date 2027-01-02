import { Effect, Stream } from "effect"
import { Editor } from "./app/Editor.ts"
import { readDeck, saveDeck } from "./app/files.ts"
import { clearSheets, prepareSheets, printDeck } from "./app/print.ts"
import { type AppServices, makeRuntime } from "./app/runtime.ts"
import type { ModeId } from "./modes/Mode.ts"
import { MODES, modeOfHash } from "./modes/registry.ts"
import { Typography } from "./render/Typography.ts"
import { createPage } from "./ui/app.ts"

const runtime = makeRuntime()

/** Starts an operation from a browser event. It runs until its first wait before this function returns. */
const run = (effect: Effect.Effect<unknown, never, AppServices>): void => {
  runtime.runFork(effect.pipe(Effect.tapCause((cause) => Effect.logError("An operation failed", cause))))
}

const queryRoot = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector)
  if (!element) throw new TypeError(`The page has no element "${selector}"`)
  return element
}

const hashOf = (id: ModeId): string => `#${MODES[id].hash}`

/** The address selects the mode, and the mode changes the address. */
const syncAddress = Effect.gen(function* () {
  const editor = yield* Editor
  const requested = modeOfHash(location.hash)
  if (requested) yield* editor.switchMode(requested)
  if (!requested) history.replaceState(null, "", hashOf((yield* editor.state).mode))

  window.addEventListener("hashchange", () => {
    const id = modeOfHash(location.hash)
    if (id) run(editor.switchMode(id))
  })
  yield* editor.changes.pipe(
    Stream.map((state) => state.mode),
    Stream.changes,
    Stream.runForEach((id) =>
      Effect.sync(() => {
        if (modeOfHash(location.hash) !== id) location.hash = hashOf(id)
      }),
    ),
  )
})

/** A frame of another site, such as itch.io, can prevent the scroll of the page. Then `#app` scrolls instead. */
const markFrame = Effect.sync(() => {
  document.documentElement.classList.toggle("framed", window.self !== window.top)
})

/** The panels stay below the header, whose height changes with the width of the window. */
const watchHeader = Effect.sync(() => {
  const header = queryRoot("header")
  new ResizeObserver(() => {
    document.documentElement.style.setProperty("--head", `${header.offsetHeight}px`)
  }).observe(header)
})

const listenToPage = Effect.gen(function* () {
  const editor = yield* Editor
  window.addEventListener("beforeprint", () => run(prepareSheets))
  window.addEventListener("afterprint", () => run(clearSheets))
  window.addEventListener("pagehide", () => run(editor.commit))
})

const main = Effect.gen(function* () {
  const editor = yield* Editor
  const typography = yield* Typography
  const drawPage = createPage(queryRoot("#app"), { editor, run }, typography, {
    saveDeck: (range) => run(saveDeck(range)),
    printDeck: (range) => run(printDeck(range)),
    readDeck: (file, use) => run(readDeck(file, use)),
  })
  yield* markFrame
  drawPage()
  yield* watchHeader
  yield* listenToPage
  yield* Effect.all(
    [
      // A stream value can be older than the fields of the page, so each draw reads the current state.
      editor.changes.pipe(Stream.runForEach(() => Effect.sync(drawPage))),
      syncAddress,
      editor.loadFonts,
      editor.loadIcons,
    ],
    { concurrency: "unbounded", discard: true },
  )
})

run(main)
