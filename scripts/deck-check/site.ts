/** The production build in a browser. The scope stops the server and the browser. */
import { type Dirent } from "node:fs"
import { readdir, stat } from "node:fs/promises"
import { join } from "node:path"
import { type Page, chromium } from "@playwright/test"
import { Effect, Schema } from "effect"
import { build, preview } from "vite"

export class CheckError extends Schema.TaggedError<CheckError, { readonly brand: unique symbol }>()(
  "CheckError",
  { message: Schema.String },
) {}

const ROOT = join(import.meta.dirname, "../..")
const SOURCES = ["src", "index.html", "vite.config.ts", "package.json", "package-lock.json"]

/** Runs a step that gives a promise. The message tells the user which step failed. */
export const attempt = <A>(message: string, run: () => Promise<A>): Effect.Effect<A, CheckError> =>
  Effect.tryPromise({
    try: run,
    catch: (cause) =>
      new CheckError({ message: `${message} ${cause instanceof Error ? cause.message : String(cause)}` }),
  })

const changeTime = async (path: string): Promise<number> => (await stat(path)).mtimeMs

/** The time of a folder also changes when a file goes away. */
const newestChange = async (path: string): Promise<number> => {
  const info = await stat(path)
  if (!info.isDirectory()) return info.mtimeMs
  const entries: ReadonlyArray<Dirent> = await readdir(path, { withFileTypes: true, recursive: true })
  const times = await Promise.all(entries.map((entry) => changeTime(join(entry.parentPath, entry.name))))
  return times.reduce((newest, time) => Math.max(newest, time), info.mtimeMs)
}

const isBuildCurrent = async (): Promise<boolean> => {
  const built = await changeTime(join(ROOT, "dist/index.html")).catch(() => 0)
  const sources = await Promise.all(SOURCES.map((source) => newestChange(join(ROOT, source))))
  return built > Math.max(...sources)
}

const buildSite = Effect.gen(function* () {
  if (yield* attempt("The command cannot read the source files.", isBuildCurrent)) return
  yield* attempt("The build failed.", () => build({ root: ROOT, logLevel: "silent" }))
})

/** The server takes a free port. */
const startServer = Effect.acquireRelease(
  attempt("The server did not start.", () =>
    preview({ root: ROOT, logLevel: "silent", preview: { host: "127.0.0.1", port: 0, open: false } }),
  ),
  (server) => Effect.promise(() => server.close()),
)

const startBrowser = Effect.acquireRelease(
  attempt("The browser did not start. Run: npx playwright install chromium.", () =>
    chromium.launch({
      // The runners of GitHub have only Google Chrome, as in "playwright.config.ts".
      ...(process.env["CI"] === undefined ? {} : { channel: "chrome" }),
      // The command closes the browser itself.
      handleSIGINT: false,
      handleSIGTERM: false,
      handleSIGHUP: false,
    }),
  ),
  (browser) => Effect.promise(() => browser.close()),
)

/** Opens an empty page, and gives it with the address of the site. */
export const openSite = Effect.gen(function* () {
  yield* buildSite
  const [server, browser] = yield* Effect.all([startServer, startBrowser], { concurrency: 2 })
  const address = server.httpServer.address()
  if (address === null || typeof address === "string") {
    return yield* new CheckError({ message: "The server has no port." })
  }
  const page: Page = yield* attempt("The browser did not open a page.", () =>
    browser.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 2 }),
  )
  return { page, url: `http://127.0.0.1:${address.port}/` }
})
