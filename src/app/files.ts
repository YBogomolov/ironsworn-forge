/** Deck files: save, open and append. */
import { Effect, Schema } from "effect"
import { deckFileName } from "../domain/deckFile.ts"
import { Editor } from "./Editor.ts"
import { type CardRange, problem, readRange } from "./State.ts"

class FileReadError extends Schema.TaggedError<FileReadError, { readonly brand: unique symbol }>()(
  "FileReadError",
  {
    message: Schema.String,
    cause: Schema.Defect(),
  },
) {}

/** The browser reads the address of a download some time after the click. */
const DOWNLOAD_TIME = "5 seconds"

const download = (name: string, content: string) =>
  Effect.acquireUseRelease(
    Effect.sync(() => URL.createObjectURL(new Blob([content], { type: "application/json" }))),
    (url) =>
      Effect.sync(() => {
        const link = document.createElement("a")
        link.href = url
        link.download = name
        link.click()
      }).pipe(Effect.andThen(Effect.sleep(DOWNLOAD_TIME))),
    (url) => Effect.sync(() => URL.revokeObjectURL(url)),
  )

export const saveDeck = Effect.fn("saveDeck")(function* (range: CardRange) {
  const editor = yield* Editor
  yield* editor.commit
  const { name, content } = readRange(yield* editor.state, range, (deck, mode, rangeName) => ({
    name: deckFileName(range === "all" ? deck.name : rangeName),
    content: JSON.stringify(mode.encode(deck), null, 1),
  }))
  yield* download(name, content)
})

export type FileUse = "open" | "append"

/** Replaces the deck with the file, or adds the cards of the file to the deck. */
export const readDeck = Effect.fn("readDeck")(
  function* (file: File, use: FileUse) {
    const editor = yield* Editor
    const json = yield* Effect.tryPromise({
      try: () => file.text(),
      catch: (cause) => new FileReadError({ message: "The browser cannot read the file.", cause }),
    })
    yield* use === "open" ? editor.openDeck(json) : editor.appendDeck(json)
  },
  Effect.catch((error) =>
    Effect.flatMap(Editor, (editor) => editor.notify(problem(`The deck did not open. ${error.message}`))),
  ),
)
