/** The markup of the card text, as a pure parser. The card renderers draw its result. */

export const curlyQuotes = (input: string): string =>
  input
    .replaceAll(/(^|[\s([“])"/g, "$1“")
    .replaceAll('"', "”")
    .replaceAll(/(^|[\s([“])'/g, "$1‘")
    .replaceAll("'", "’")

export type Inline =
  | { readonly kind: "text" | "bold" | "italic" | "move"; readonly text: string }
  | { readonly kind: "clock"; readonly segments: number }
  | { readonly kind: "tally" }

/** Splits a plain text at its move names. */
const markMoves = (input: string, moves: RegExp | null): ReadonlyArray<Inline> => {
  if (!moves) return [{ kind: "text", text: input }]
  const parts: Array<Inline> = []
  let end = 0
  for (const match of input.matchAll(moves)) {
    parts.push({ kind: "text", text: input.slice(end, match.index) }, { kind: "move", text: match[0] })
    end = match.index + match[0].length
  }
  parts.push({ kind: "text", text: input.slice(end) })
  return parts
}

const tokenise = (
  input: string,
  tokens: RegExp,
  parseToken: (token: string) => Inline,
  parsePlain: (plain: string) => ReadonlyArray<Inline>,
): ReadonlyArray<Inline> =>
  curlyQuotes(input)
    .split(tokens) // the odd parts are the tokens
    .flatMap((part, index) => (index % 2 === 1 ? [parseToken(part)] : parsePlain(part)))
    .filter((part) => !(part.kind === "text" && part.text === ""))

const parseEmphasis = (token: string): Inline =>
  token.startsWith("**")
    ? { kind: "bold", text: token.slice(2, -2) }
    : { kind: "italic", text: token.slice(1, -1) }

/** Ironsworn cards: `**bold**` and `*italic*`. */
export const parseAssetText = (input: string, moves: RegExp | null): ReadonlyArray<Inline> =>
  tokenise(input, /(\*\*.+?\*\*|\*.+?\*)/g, parseEmphasis, (plain) => markMoves(plain, moves))

const WORD_JOINER = "\u2060"
const keepMinusSigns = (input: string): string => input.replaceAll(/(^|[\s(])-(?=\w)/g, `$1-${WORD_JOINER}`)

const parseStarToken = (token: string): Inline => {
  if (token.startsWith("[")) {
    const segments = /\d+/.exec(token)?.[0]
    return segments === undefined ? { kind: "tally" } : { kind: "clock", segments: Number(segments) }
  }
  return token.startsWith("_") ? { kind: "move", text: token.slice(1, -1) } : parseEmphasis(token)
}

/** Starforged cards add `_move_`, `[clock 6]` and `[box]`. */
export const parseStarText = (input: string, moves: RegExp | null): ReadonlyArray<Inline> =>
  tokenise(input, /(\*\*.+?\*\*|\*.+?\*|_[^_]+_|\[clock \d+\] ?|\[box\] ?)/gi, parseStarToken, (plain) =>
    markMoves(keepMinusSigns(plain), moves),
  )

export type Block =
  | { readonly kind: "paragraph" | "bullet" | "circle"; readonly text: string }
  /** A line to write on, with an optional check box */
  | { readonly kind: "writeIn"; readonly label: string; readonly box: boolean }
  /** A coloured row with a text at each end */
  | { readonly kind: "choice"; readonly left: string; readonly right: string }

const BULLET = /^\s*[-•]\s+(.*)/
const CIRCLE = /^\s*o\s+(.*)/

const nonEmptyLines = (input: string): ReadonlyArray<string> => {
  const lines = input.split("\n").filter((line) => line.trim())
  return lines.length > 0 ? lines : [""]
}

/** The first line of an ability stands next to its marker, so it is never an option. */
export const parseAssetBlocks = (input: string): ReadonlyArray<Block> =>
  nonEmptyLines(input).map((line, index): Block => {
    const bullet = index > 0 ? BULLET.exec(line)?.[1] : undefined
    if (bullet !== undefined) return { kind: "bullet", text: bullet }
    const circle = index > 0 ? CIRCLE.exec(line)?.[1] : undefined
    if (circle !== undefined) return { kind: "circle", text: circle }
    const label = /^(.*?):?\s*_{2,}\s*$/.exec(line)?.[1]
    return label === undefined ? { kind: "paragraph", text: line } : { kind: "writeIn", label, box: false }
  })

export const parseStarBlocks = (input: string): ReadonlyArray<Block> =>
  nonEmptyLines(input).map((line): Block => {
    const bullet = BULLET.exec(line)?.[1]
    if (bullet !== undefined) return { kind: "bullet", text: bullet }
    const choice = CIRCLE.exec(line)?.[1]
    if (choice !== undefined) {
      const [left = "", ...right] = choice.split("|")
      return { kind: "choice", left: left.trim(), right: right.join("|").trim() }
    }
    const writeIn = /^(.*?):?\s*_{2,}\s*(\[\s*\])?\s*$/.exec(line)
    return writeIn
      ? { kind: "writeIn", label: writeIn[1] ?? "", box: writeIn[2] !== undefined }
      : { kind: "paragraph", text: line }
  })

/** Splits a comma-separated list, as in the form fields. */
export const splitList = (input: string): ReadonlyArray<string> =>
  input
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
