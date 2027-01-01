/**
 * Checks a deck file: the values, the icons and the fit of the text on each card.
 * Usage: npm run deck:check -- <deck.json> [--json] [--all] [--png <file>] [--card <number or title>]
 */
import { readFile } from "node:fs/promises"
import { resolve } from "node:path"
import { parseArgs } from "node:util"
import { Cause, Effect, Exit, Fiber } from "effect"
import { checkDeck } from "./deck-check/check.ts"
import { describeReport, hasProblem } from "./deck-check/report.ts"
import { CheckError, attempt } from "./deck-check/site.ts"

const USAGE =
  "Usage: npm run deck:check -- <deck.json> [--json] [--all] [--png <file>] [--card <number or title>]"
const FAILURE = 2

/** npm starts the command in the folder of the repo. INIT_CWD is the folder of the user. */
const pathOf = (file: string): string => resolve(process.env["INIT_CWD"] ?? process.cwd(), file)

const readArguments = Effect.try({
  try: () =>
    parseArgs({
      allowPositionals: true,
      options: {
        json: { type: "boolean", default: false },
        all: { type: "boolean", default: false },
        png: { type: "string" },
        card: { type: "string" },
      },
    }),
  catch: (cause) => new CheckError({ message: `${cause instanceof Error ? cause.message : ""}\n${USAGE}` }),
})

/** Prints the result, and gives the exit code. */
const command = Effect.gen(function* () {
  const { positionals, values } = yield* readArguments
  const [file, ...others] = positionals
  if (file === undefined || others.length > 0) return yield* new CheckError({ message: USAGE })
  const json = yield* attempt("The command cannot read the deck.", () => readFile(pathOf(file), "utf8"))
  const report = yield* checkDeck(json, {
    card: values.card,
    png: values.png === undefined ? undefined : pathOf(values.png),
  })
  console.log(values.json ? JSON.stringify(report) : describeReport(report, values.all))
  return hasProblem(report) ? 1 : 0
})

const fiber = Effect.runFork(command)
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
  process.once(signal, () => {
    Effect.runFork(Fiber.interrupt(fiber))
  })
}
fiber.addObserver((exit) => {
  if (Exit.isSuccess(exit)) {
    process.exitCode = exit.value
    return
  }
  const isStopped = Cause.hasInterruptsOnly(exit.cause)
  const error: unknown = Cause.squash(exit.cause)
  const message = error instanceof Error ? error.message : String(error)
  console.error(isStopped ? "The check was stopped." : message)
  // A build that runs must not keep the command active.
  process.exit(FAILURE)
})
