/** The result of a check, and its text. Agents pay for each word, so the text is short. */
import { type Problem, describeProblems } from "./problems.ts"

export type FitStatus = "standard" | "reduced" | "too long"

export interface CardResult {
  /** The position in the deck. The first card is 1. */
  readonly number: number
  readonly title: string
  readonly status: FitStatus
  /** The text size in points, if the page reports it */
  readonly size?: number
  /** The message of the page */
  readonly message: string
}

export type FontKind = "commercial" | "substitute"

export interface Report {
  readonly mode: string
  /** Undefined if the page was not necessary */
  readonly fonts?: FontKind
  readonly cards: ReadonlyArray<CardResult>
  readonly problems: ReadonlyArray<Problem>
  readonly warnings: ReadonlyArray<string>
}

/** Reads the message that the page shows for a card. Gives undefined for a message that is not about the fit. */
export const readFit = (
  message: string,
  isTooLong: boolean,
): Pick<CardResult, "status" | "size" | "message"> | undefined => {
  if (/too long|too many rows/.test(message)) return isTooLong ? { status: "too long", message } : undefined
  const size = /fits at ([\d.]+) pt/.exec(message)?.[1]
  if (size !== undefined) return { status: "reduced", size: Number(size), message }
  if (message.includes("smaller text")) return { status: "reduced", message }
  // The official cards also use the tighter spacing. An empty row of a Delve card is not about the size.
  return /standard spacing|tighter spacing|All rows fit|rows? (is|are) empty/.test(message)
    ? { status: "standard", message }
    : undefined
}

const describeCard = ({ number, title, size, message }: CardResult): string => {
  const text = size === undefined ? message.replace(/\.$/, "") : `fits at ${size} pt`
  return `${number} ${title}: ${text.charAt(0).toLowerCase()}${text.slice(1)}`
}

const describeSummary = ({ cards, fonts }: Report): string => {
  const count = (status: FitStatus) => cards.filter((card) => card.status === status).length
  return `${cards.length} ${cards.length === 1 ? "card" : "cards"}: ${count("standard")} standard, ${count("reduced")} reduced, ${count("too long")} too long. Fonts: ${fonts ?? "not checked"}`
}

export const describeReport = (report: Report, showAll: boolean): string =>
  [
    ...describeProblems(report.problems),
    ...report.cards.filter(({ status }) => showAll || status !== "standard").map(describeCard),
    ...report.warnings.map((warning) => `Warning: ${warning}`),
    describeSummary(report),
  ].join("\n")

/** A smaller text size is not a problem. */
export const hasProblem = ({ cards, problems }: Report): boolean =>
  problems.length > 0 || cards.some(({ status }) => status === "too long")
