/** Compares a deck file with the deck that the app makes from it. The app gives no message for a value that it changes. */
import { Predicate } from "effect"

export interface Problem {
  /** The position in the file, for example "cards[2].track.max". The first card is 0. */
  readonly path: string
  readonly message: string
}

const UNKNOWN_KEY = "unknown key"
const MAX_VALUE_LENGTH = 40

/** The app leaves out these keys of an icon if the picture is not valid. */
const PICTURE_KEYS = new Set(["data", "fit", "src", "style"])

/** Older versions of the app saved a random "id" and the number of "copies" in each card. They have no effect. */
const OLD_KEY = /^cards\[\d+\]\.(?:id|copies)$/

const show = (value: unknown): string => {
  const json = JSON.stringify(value)
  return json.length > MAX_VALUE_LENGTH ? `${json.slice(0, MAX_VALUE_LENGTH)}…` : json
}

const compareMissing = (path: string, key: string, value: unknown): ReadonlyArray<Problem> => {
  if (OLD_KEY.test(path)) return []
  if (!PICTURE_KEYS.has(key)) return [{ path, message: UNKNOWN_KEY }]
  return value === null ? [] : [{ path, message: `${show(value)} is not valid and was dropped` }]
}

/** `input` is the JSON of the file, and `output` is what the app saves after it opened the file. */
export const findProblems = (input: unknown, output: unknown, path = ""): ReadonlyArray<Problem> => {
  if (Array.isArray(input) && Array.isArray(output)) {
    return input.flatMap((item: unknown, index) =>
      index < output.length
        ? findProblems(item, output[index], `${path}[${index}]`)
        : [{ path: `${path}[${index}]`, message: `${show(item)} was dropped, because the list is too long` }],
    )
  }
  if (Predicate.isObject(input) && Predicate.isObject(output)) {
    return Object.entries(input).flatMap(([key, value]) => {
      const keyPath = path ? `${path}.${key}` : key
      return Object.hasOwn(output, key)
        ? findProblems(value, output[key], keyPath)
        : compareMissing(keyPath, key, value)
    })
  }
  // A row of a Delve table can be a text without its roll range.
  const isShortRow = typeof input === "string" && Predicate.isObject(output) && output["t"] === input
  return input === output || isShortRow
    ? []
    : [{ path, message: `${show(input)} changed to ${show(output)}` }]
}

/** Joins the same unknown key of many cards into one line. */
export const describeProblems = (problems: ReadonlyArray<Problem>): ReadonlyArray<string> => {
  const groups = Map.groupBy(problems, ({ path, message }) =>
    message === UNKNOWN_KEY ? path.replace(/^cards\[\d+\]/, "cards[*]") : path,
  )
  return [...groups].flatMap(([pattern, group]) =>
    group.length > 1 && pattern.startsWith("cards[*]")
      ? [`${pattern}: ${UNKNOWN_KEY} (${group.length} cards)`]
      : group.map(({ path, message }) => `${path}: ${message}`),
  )
}
