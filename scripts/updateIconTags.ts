/**
 * Reads the tags of game-icons.net, and writes them to "src/data/icon-tags.json". The site does not let the pages of
 * other sites read its files, so the app has its own copy.
 * Usage: npm run icon-tags
 */
import { writeFile } from "node:fs/promises"
import { join } from "node:path"

const SITE = "https://game-icons.net"
const OUTPUT = join(import.meta.dirname, "../src/data/icon-tags.json")
const REQUESTS = 3
/** Fewer tags than this show that the site has a new layout. */
const MIN_TAGS = 100

const readPage = async (path: string): Promise<string> => {
  const response = await fetch(`${SITE}${path}`, { signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(`${path}: ${response.status}`)
  return response.text()
}

/** Each link of the list has an icon, the name of the tag, a dash and the number of icons. */
const TAG_LINK = /<a href="(\/tags\/[a-z0-9-]+\.html)"><img [^>]*>([^<]+?) — (\d+)/g
const ICON_LINK = /href="\/1x1\/([a-z0-9-]+\/[a-z0-9-]+)\.html"/g

const links = [...(await readPage("/tags.html")).matchAll(TAG_LINK)].map(
  ([, path = "", name = "", count]) => ({
    path,
    name: name.replaceAll("&amp;", "&"),
    count: Number(count),
  }),
)
if (links.length < MIN_TAGS) throw new Error(`The page has only ${links.length} tags.`)

const tags = new Map<string, ReadonlyArray<string>>()
const queue = [...links]
const readNext = async (): Promise<void> => {
  const link = queue.shift()
  if (!link) return
  const icons = [...(await readPage(link.path)).matchAll(ICON_LINK)].map(([, ref = ""]) => ref)
  const unique = [...new Set(icons)].toSorted()
  if (unique.length !== link.count) {
    throw new Error(`${link.name} has ${unique.length} icons. The expected number is ${link.count}.`)
  }
  tags.set(link.name, unique)
  await readNext()
}
await Promise.all(Array.from({ length: REQUESTS }, readNext))

const rows = [...tags]
  .toSorted(([a], [b]) => (a < b ? -1 : 1))
  .map(([name, icons]) => `${JSON.stringify(name)}:${JSON.stringify(icons)}`)
await writeFile(OUTPUT, `{\n${rows.join(",\n")}\n}\n`)
console.log(`${tags.size} tags`)
