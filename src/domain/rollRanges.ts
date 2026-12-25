import { type DelveCard, TABLE_SPECS, type TableName } from "./DelveDeck.ts"

type Range = readonly [from: number, to: number]

const RANGE = /^(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?$/

/** On percentile dice, "00" is 100. */
const parseRoll = (digits: string): number => (/^0+$/.test(digits) ? 100 : Number(digits))
const formatRoll = (roll: number): string => (roll === 100 ? "00" : String(roll))

export const parseRange = (input: string): Range | null => {
  const [, first, last] = RANGE.exec(input.trim()) ?? []
  if (first === undefined) return null
  const from = parseRoll(first)
  const to = last === undefined ? from : parseRoll(last)
  return from >= 1 && from <= to && to <= 100 ? [from, to] : null
}

const gap = (from: number, to: number): string =>
  `No row covers ${from}${to > from ? `-${formatRoll(to)}` : ""}.`

/** Describes the first problem in the roll ranges of a table. Gives an empty string if there is none. */
export const describeRangeProblem = (card: DelveCard, table: TableName): string => {
  const { from, to } = TABLE_SPECS[card.kind][table]
  let next = from
  for (const { r } of card[table]) {
    const range = parseRange(r)
    if (!range) return `"${r}" is not a roll range. Use a form such as 21-43.`
    if (range[0] > next) return gap(next, range[0] - 1)
    if (range[0] < next) return `The range ${r} repeats a number or is not in order.`
    next = range[1] + 1
  }
  if (next <= to) return gap(next, to)
  return next === to + 1 ? "" : `A ${card.kind.toLowerCase()} stops at ${formatRoll(to)} in this table.`
}

/** The roll range for a new row at the end of a table. */
export const nextRange = (card: DelveCard, table: TableName): string => {
  const last = parseRange(card[table].at(-1)?.r ?? "")
  const next = last ? last[1] + 1 : TABLE_SPECS[card.kind][table].from
  return next > 100 ? "" : formatRoll(next)
}

/** Removes a bullet or a roll number from the start of a pasted line. */
export const stripRoll = (line: string): string =>
  line.replace(/^\s*(?:[-•*]\s+|\d{1,3}(?:\s*[-–]\s*\d{1,3})?[\s.:)\t]+)/, "").trim()
