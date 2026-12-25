/**
 * Reads the official PDF files, and writes the text and its positions to the folder "reference".
 * Usage: npm run references -- <folder with the PDF files>
 */
import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { GAMES } from "./games.ts"
import { readPdfCards } from "./pdfCards.ts"

const folder = process.argv[2]
if (folder === undefined) throw new Error("Give the folder with the official PDF files.")

await Promise.all(
  GAMES.map(async ({ hash, file, grid, cardCount }) => {
    const cells = await readPdfCards(new Uint8Array(await readFile(join(folder, file))), grid)
    // The first page can be a cover. The back of a card has a maximum of two lines.
    const hasCover = hash !== "delve"
    const cards = cells.filter(({ page, lines }) => !(hasCover && page === 1) && lines.length > 2)
    if (cards.length !== cardCount) {
      throw new Error(`${file} has ${cards.length} cards. The expected number is ${cardCount}.`)
    }
    const rows = cards.map((card) => JSON.stringify(card)).join(",\n")
    await writeFile(join(import.meta.dirname, "reference", `${hash}.json`), `[\n${rows}\n]\n`)
  }),
)
