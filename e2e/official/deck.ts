/** Prints a deck of the app, and finds the official card for each printed card. */
import type { Page } from "@playwright/test"
import { chooseDeck, expect } from "../fixtures.ts"
import type { OfficialGame } from "./games.ts"
import { type PdfCard, readPdfCards } from "./pdfCards.ts"
import assets from "./reference/assets.json" with { type: "json" }
import delve from "./reference/delve.json" with { type: "json" }
import starforged from "./reference/starforged.json" with { type: "json" }
import sunderedIsles from "./reference/sundered-isles.json" with { type: "json" }

export const REFERENCES: Readonly<Record<OfficialGame["hash"], ReadonlyArray<PdfCard>>> = {
  assets,
  delve,
  starforged,
  "sundered-isles": sunderedIsles,
}

/** The misprints of the official sheets. The app has the correct words. */
const MISPRINTS = [
  ["SHAD0W-WALK", "SHADOW-WALK"],
  ["COMMMANDER", "COMMANDER"],
] as const
const correct = (text: string): string =>
  MISPRINTS.reduce((result, [misprint, word]) => result.replace(misprint, word), text)

/** The text without spaces and option symbols. The line breaks can thus be different. */
export const textOf = ({ lines }: PdfCard): string =>
  correct(lines.map(({ text }) => text).join("")).replaceAll(/[\s✴]/g, "")

interface PrintedDeck {
  readonly cards: ReadonlyArray<PdfCard>
  /** The state of the markers on each card. True is a filled marker. */
  readonly markers: ReadonlyArray<ReadonlyArray<boolean>>
}

/** Adds each official card from the list of the app. */
export const addOfficialCards = async (page: Page, game: OfficialGame): Promise<void> => {
  await page.goto(`/#${game.hash}`)
  await chooseDeck(page, JSON.stringify({ ...game.emptyDeck, backs: false }))
  await expect(page.locator("#deck .row")).toHaveCount(1)

  // The clicks are in the page, because one round trip for each of them takes too much time.
  await page.evaluate(async (count) => {
    const nextFrame = () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve())
      })
    const until = async (isReady: () => boolean) => {
      while (!isReady()) await nextFrame()
    }
    const dialog = document.querySelector<HTMLDialogElement>("#dlgT")
    const open = [...document.querySelectorAll<HTMLElement>("#deck button")].find(
      (button) => button.textContent === "From official",
    )
    for (let index = 0; index < count; index++) {
      open?.click()
      await until(() => dialog?.open === true)
      dialog?.querySelectorAll<HTMLElement>(".list button")[index]?.click()
      await until(() => dialog?.open === false)
      await nextFrame() // the "close" event of the dialog
    }
  }, game.cardCount)
  const rows = page.locator("#deck .row")
  await expect(rows).toHaveCount(game.cardCount + 1)

  // The first card is not an official card.
  await rows.first().locator("button").click()
  await page.locator("#deck").getByRole("button", { name: "Delete", exact: true }).click()
  await expect(rows).toHaveCount(game.cardCount)
}

/** Prints the deck to a PDF file, and reads the file. */
export const printDeck = async (page: Page, game: OfficialGame): Promise<PrintedDeck> => {
  await page.evaluate(() => document.fonts.ready.then(() => null))
  await page.getByRole("button", { name: "Print or save PDF" }).click()
  await expect(page.locator("html")).toHaveAttribute("data-printed", /./)

  await page.emulateMedia({ media: "print" }) // the sheets are not visible on the screen
  const markers = await page.locator("#sheets .sheet > div").evaluateAll((cards) =>
    cards.map((card) =>
      [...card.querySelectorAll(".ab-, .pick")].map((ability) => {
        const shape = ability.querySelector<SVGGeometryElement>("svg circle, svg path")
        if (!shape) return false
        const { x, y, width, height } = shape.getBBox()
        const centre = new DOMPoint(x + width / 2, y + height / 2)
        return shape.isPointInFill(centre) && shape.getAttribute("fill") !== "#fff"
      }),
    ),
  )
  const pdf = await page.pdf({ preferCSSPageSize: true })
  return { cards: await readPdfCards(new Uint8Array(pdf), game.grid), markers }
}

export interface Pair {
  readonly name: string
  readonly official: PdfCard
  readonly printed: PdfCard
  readonly markers: ReadonlyArray<boolean>
}

/** Finds the official card for each printed card. The two must have the same text. */
export const pairCards = (game: OfficialGame, { cards, markers }: PrintedDeck): ReadonlyArray<Pair> => {
  const officials = new Map(REFERENCES[game.hash].map((card) => [textOf(card), card]))
  return cards.flatMap((printed, i): ReadonlyArray<Pair> => {
    const text = textOf(printed)
    const official = officials.get(text)
    return official ? [{ name: text.slice(0, 40), official, printed, markers: markers[i] ?? [] }] : []
  })
}
