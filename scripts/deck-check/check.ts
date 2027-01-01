/** Checks one deck file. */
import { Effect, Result } from "effect"
import type { Page } from "@playwright/test"
import { parseDeckFile } from "../../src/domain/deckFile.ts"
import type { ModeId } from "../../src/modes/Mode.ts"
import { MODES, modeOfFormat } from "../../src/modes/registry.ts"
import { type IconState, readPage } from "./page.ts"
import { type Problem, findProblems } from "./problems.ts"
import type { Report } from "./report.ts"
import { CheckError, attempt, openSite } from "./site.ts"

export interface CheckOptions {
  /** The number or the title of the only card to check */
  readonly card?: string | undefined
  /** The complete path of the contact sheet */
  readonly png?: string | undefined
  /** The tests use it to answer the network requests of the page. */
  readonly preparePage?: (page: Page) => Promise<void>
}

interface IconUse {
  readonly path: string
  readonly ref: string
}

const readDeck = <K extends ModeId>(id: K, content: object) => {
  const mode = MODES[id]
  const deck = mode.decode(content)
  return {
    encoded: mode.encode(deck),
    titles: deck.cards.map(({ title }) => title.trim().replaceAll(/\s+/g, " ") || "Untitled"),
    cardIcons: deck.cards.map(({ icon }) => (icon.art ? "" : icon.ref)),
    backIcon: deck.backOwn ? "" : deck.backIcon,
  }
}

/** Gives the indexes of the cards to check. */
const selectCards = (titles: ReadonlyArray<string>, card: string | undefined) => {
  const all = titles.map((_, index) => index)
  if (card === undefined) return Effect.succeed(all)
  const name = card.trim().toLowerCase()
  const matches = all.filter((index) =>
    /^\d+$/.test(name) ? index + 1 === Number(name) : titles[index]?.toLowerCase() === name,
  )
  if (matches.length === 1) return Effect.succeed(matches)
  const numbers = matches.map((index) => index + 1).join(", ")
  return new CheckError({
    message:
      matches.length === 0
        ? `The deck has no card "${card}".`
        : `More than one card has the title "${card}". Use a number: ${numbers}.`,
  })
}

const failedDeck = (path: string, message: string): Report => ({
  mode: "unknown",
  cards: [],
  problems: [{ path, message }],
  warnings: [],
})

const findUnknownIcons = (uses: ReadonlyArray<IconUse>, icons: ReadonlyMap<string, IconState>) =>
  uses
    .filter(({ ref }) => icons.get(ref) === "unknown")
    .map(({ path, ref }): Problem => ({ path, message: `the icon library has no icon "${ref}"` }))

export const checkDeck = Effect.fn("checkDeck")(function* (
  json: string,
  { card, png, preparePage }: CheckOptions = {},
) {
  const file = parseDeckFile(json)
  if (Result.isFailure(file)) return failedDeck("file", file.failure.message)
  const { content, format } = file.success
  const fileCards = content["cards"]
  const id = modeOfFormat(format)
  if (!Array.isArray(fileCards) || fileCards.length === 0) return failedDeck("cards", "the deck has no cards")
  if (id === undefined) {
    return failedDeck("cards", 'no card has "abilities", "features" or "dangers", so the game is not clear')
  }

  const { encoded, titles, cardIcons, backIcon } = readDeck(id, content)
  const selected = yield* selectCards(titles, card)
  const isSelected = (path: string) =>
    card === undefined || selected.some((index) => new RegExp(`^cards\\[${index}\\]`).test(path))
  const valueProblems = findProblems(content, encoded).filter(({ path }) => isSelected(path))
  const iconUses = [
    { path: "backIcon", ref: backIcon },
    ...cardIcons.map((ref, index) => ({ path: `cards[${index}].icon.ref`, ref })),
  ].filter(({ path, ref }) => ref !== "" && isSelected(path))

  const { page, url } = yield* openSite
  if (preparePage) yield* attempt("The page is not ready.", () => preparePage(page))
  const cards: ReadonlyArray<unknown> = fileCards
  const { results, fonts, icons } = yield* readPage(page, url, {
    hash: `#${MODES[id].hash}`,
    content: { ...content, cards: selected.map((index) => cards[index]) },
    cards: selected.map((index) => ({ number: index + 1, title: titles[index] ?? "" })),
    iconRefs: new Set(iconUses.map(({ ref }) => ref)),
    png,
  })

  const isLibraryAvailable = ![...icons.values()].includes("unavailable")
  return {
    mode: MODES[id].hash,
    fonts: fonts.kind,
    cards: results,
    problems: [...valueProblems, ...findUnknownIcons(iconUses, icons)],
    warnings: [
      ...(isLibraryAvailable ? [] : ["the icon library is not available, so not all icons were checked"]),
      ...(fonts.hasFailed ? ["a substitute font did not load, so the fit is not reliable"] : []),
    ],
  } satisfies Report
}, Effect.scoped)
