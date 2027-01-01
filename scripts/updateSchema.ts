/**
 * Writes the JSON Schema of the deck files to "schema/deck.schema.json".
 * Usage: npm run schema
 */
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { deckJsonSchema } from "../src/domain/strictDeck.ts"

const OUTPUT = join(import.meta.dirname, "../schema/deck.schema.json")

await writeFile(OUTPUT, `${JSON.stringify(deckJsonSchema(), null, 2)}\n`)
